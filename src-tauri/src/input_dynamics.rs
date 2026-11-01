// Tier 1 sensing — keyboard & mouse DYNAMICS, not contents.
// We count events and measure timings only. No key codes, no text, ever.
// This is explicitly not a keylogger: aggregates are all that exist in memory.
use parking_lot::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;

/// Settings can turn sensing off. Nothing is counted while it is.
static ENABLED: AtomicBool = AtomicBool::new(true);

pub fn set_enabled(on: bool) {
    ENABLED.store(on, Ordering::Relaxed);
}

#[derive(Default)]
struct Counters {
    keystrokes: AtomicU64,
    backspaces: AtomicU64,
    clicks: AtomicU64,
    mouse_distance_px: AtomicU64,
    direction_reversals: AtomicU64, // proxy for cursor path overshoot
}

pub struct InputDynamics {
    counters: Counters,
    last_key: Mutex<Option<Instant>>,
    key_intervals: Mutex<Vec<f64>>, // ms, for variance
    last_mouse: Mutex<Option<(i32, i32)>>,
    window_start: Mutex<Instant>,
}

impl InputDynamics {
    pub fn new() -> Self {
        InputDynamics {
            counters: Counters::default(),
            last_key: Mutex::new(None),
            key_intervals: Mutex::new(Vec::new()),
            last_mouse: Mutex::new(None),
            window_start: Mutex::new(Instant::now()),
        }
    }

    pub fn on_key(&self, is_backspace: bool) {
        if !ENABLED.load(Ordering::Relaxed) {
            return;
        }
        self.counters.keystrokes.fetch_add(1, Ordering::Relaxed);
        if is_backspace {
            self.counters.backspaces.fetch_add(1, Ordering::Relaxed);
        }
        let now = Instant::now();
        let mut last = self.last_key.lock();
        if let Some(prev) = *last {
            let ms = now.duration_since(prev).as_secs_f64() * 1000.0;
            if ms < 5000.0 {
                self.key_intervals.lock().push(ms);
            }
        }
        *last = Some(now);
    }

    pub fn on_click(&self) {
        if !ENABLED.load(Ordering::Relaxed) {
            return;
        }
        self.counters.clicks.fetch_add(1, Ordering::Relaxed);
    }

    pub fn on_mouse_move(&self, x: i32, y: i32) {
        if !ENABLED.load(Ordering::Relaxed) {
            return;
        }
        let mut last = self.last_mouse.lock();
        if let Some((px, py)) = *last {
            let dx = (x - px) as f64;
            let dy = (y - py) as f64;
            let dist = (dx * dx + dy * dy).sqrt() as u64;
            self.counters
                .mouse_distance_px
                .fetch_add(dist, Ordering::Relaxed);
            // crude reversal detection on x-axis
            if dx.abs() > 2.0 && (x - px).signum() != (px).signum() {
                self.counters
                    .direction_reversals
                    .fetch_add(1, Ordering::Relaxed);
            }
        }
        *last = Some((x, y));
    }

    /// Drain the window into a sample and reset counters. Called each minute.
    pub fn drain(&self) -> RawInputWindow {
        let elapsed = {
            let mut ws = self.window_start.lock();
            let e = ws.elapsed().as_secs_f64().max(1.0);
            *ws = Instant::now();
            e
        };
        let mins = elapsed / 60.0;
        let keys = self.counters.keystrokes.swap(0, Ordering::Relaxed);
        let backs = self.counters.backspaces.swap(0, Ordering::Relaxed);
        let clicks = self.counters.clicks.swap(0, Ordering::Relaxed);
        let dist = self.counters.mouse_distance_px.swap(0, Ordering::Relaxed);
        let reversals = self.counters.direction_reversals.swap(0, Ordering::Relaxed);

        let intervals = std::mem::take(&mut *self.key_intervals.lock());
        let var = variance(&intervals);

        RawInputWindow {
            keystroke_rate: keys as f64 / mins,
            keystroke_var: var,
            backspace_ratio: if keys > 0 { backs as f64 / keys as f64 } else { 0.0 },
            click_rate: clicks as f64 / mins,
            cursor_velocity: dist as f64 / elapsed,
            path_overshoot: if clicks > 0 {
                reversals as f64 / clicks as f64
            } else {
                0.0
            },
        }
    }
}

#[derive(Debug, Clone)]
pub struct RawInputWindow {
    pub keystroke_rate: f64,
    pub keystroke_var: f64,
    pub backspace_ratio: f64,
    pub click_rate: f64,
    pub cursor_velocity: f64,
    pub path_overshoot: f64,
}

fn variance(v: &[f64]) -> f64 {
    if v.len() < 2 {
        return 0.0;
    }
    let mean = v.iter().sum::<f64>() / v.len() as f64;
    v.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / v.len() as f64
}

/// Installs the low-level Windows kbd/mouse hooks on a dedicated thread.
/// On non-Windows (dev), this is a no-op so the project still builds.
pub fn start(dynamics: Arc<InputDynamics>) {
    #[cfg(windows)]
    windows_hook::install(dynamics);
    #[cfg(not(windows))]
    {
        let _ = dynamics;
        log::warn!("input hooks unavailable on this platform — Tier 1 disabled");
    }
}

#[cfg(windows)]
mod windows_hook {
    use super::InputDynamics;
    use std::sync::Arc;
    use std::sync::OnceLock;
    use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::WindowsAndMessaging::*;

    static DYN: OnceLock<Arc<InputDynamics>> = OnceLock::new();

    const VK_BACK: u32 = 0x08;

    pub fn install(dynamics: Arc<InputDynamics>) {
        let _ = DYN.set(dynamics);
        std::thread::spawn(|| unsafe {
            let _kbd = SetWindowsHookExW(WH_KEYBOARD_LL, Some(kbd_proc), None, 0);
            let _mouse = SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_proc), None, 0);
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        });
    }

    unsafe extern "system" fn kbd_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 && wparam.0 as u32 == WM_KEYDOWN {
            let kb = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
            if let Some(d) = DYN.get() {
                d.on_key(kb.vkCode == VK_BACK);
            }
        }
        CallNextHookEx(None, code, wparam, lparam)
    }

    unsafe extern "system" fn mouse_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 {
            let ms = &*(lparam.0 as *const MSLLHOOKSTRUCT);
            if let Some(d) = DYN.get() {
                match wparam.0 as u32 {
                    WM_LBUTTONDOWN | WM_RBUTTONDOWN => d.on_click(),
                    WM_MOUSEMOVE => d.on_mouse_move(ms.pt.x, ms.pt.y),
                    _ => {}
                }
            }
        }
        CallNextHookEx(None, code, wparam, lparam)
    }
}
