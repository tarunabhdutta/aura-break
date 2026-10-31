// Tier 0 active-window watcher. Powers Flow Guard: which app is foreground,
// is it a whitelisted DCC app, is it fullscreen, how often is the user
// switching windows (focus fragmentation signal).
use parking_lot::Mutex;
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::OnceLock;
use std::time::Duration;
use tauri::AppHandle;

static ACTIVE_APP: OnceLock<Mutex<Option<String>>> = OnceLock::new();
static SWITCHES: AtomicI64 = AtomicI64::new(0);
static IS_FULLSCREEN: OnceLock<Mutex<bool>> = OnceLock::new();

// Digital-content-creation apps where nudges should defer (non-critical only).
const DCC_APPS: &[&str] = &[
    "premiere", "afterfx", "adobe premiere", "blender", "maya", "houdini",
    "resolve", "davinci", "photoshop", "nuke", "fusion", "cinema 4d",
    "toonboom", "harmony", "tvpaint", "krita",
];

pub fn start(_app: AppHandle) {
    ACTIVE_APP.get_or_init(|| Mutex::new(None));
    IS_FULLSCREEN.get_or_init(|| Mutex::new(false));
    std::thread::spawn(move || {
        let mut last: Option<String> = None;
        loop {
            std::thread::sleep(Duration::from_secs(2));
            let (title, fullscreen) = foreground_window();
            if let Some(slot) = ACTIVE_APP.get() {
                *slot.lock() = title.clone();
            }
            if let Some(slot) = IS_FULLSCREEN.get() {
                *slot.lock() = fullscreen;
            }
            if title != last {
                SWITCHES.fetch_add(1, Ordering::Relaxed);
                last = title;
            }
        }
    });
}

pub fn active_app() -> Option<String> {
    ACTIVE_APP.get().and_then(|m| m.lock().clone())
}

pub fn switch_count_and_reset() -> i64 {
    SWITCHES.swap(0, Ordering::Relaxed)
}

/// True when a DCC app is foreground AND fullscreen — Flow Guard trigger.
pub fn in_creative_flow() -> bool {
    let fullscreen = IS_FULLSCREEN.get().map(|m| *m.lock()).unwrap_or(false);
    let app = active_app().unwrap_or_default().to_lowercase();
    fullscreen && DCC_APPS.iter().any(|d| app.contains(d))
}

pub fn is_dcc_app() -> bool {
    let app = active_app().unwrap_or_default().to_lowercase();
    DCC_APPS.iter().any(|d| app.contains(d))
}

fn foreground_window() -> (Option<String>, bool) {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::{HWND, RECT};
        use windows::Win32::UI::WindowsAndMessaging::{
            GetForegroundWindow, GetWindowRect, GetWindowTextW,
        };
        unsafe {
            let hwnd: HWND = GetForegroundWindow();
            if hwnd.0.is_null() {
                return (None, false);
            }
            let mut buf = [0u16; 512];
            let len = GetWindowTextW(hwnd, &mut buf);
            let title = if len > 0 {
                Some(String::from_utf16_lossy(&buf[..len as usize]))
            } else {
                None
            };
            let mut rect = RECT::default();
            let fullscreen = if GetWindowRect(hwnd, &mut rect).is_ok() {
                covers_primary_monitor(&rect)
            } else {
                false
            };
            return (title, fullscreen);
        }
    }
    #[allow(unreachable_code)]
    (None, false)
}

#[cfg(windows)]
fn covers_primary_monitor(rect: &windows::Win32::Foundation::RECT) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    unsafe {
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        (rect.right - rect.left) >= sw && (rect.bottom - rect.top) >= sh
    }
}
