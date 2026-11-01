// Tier 0 idle / away detection. Uses GetLastInputInfo — no permission.
// An absence >= 5 min is logged as an `away` break event; a long gap is
// auto-classified, so an irregular absence needs no action.
use crate::{break_engine::EngineState, AppState};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const AWAY_THRESHOLD_S: u64 = 5 * 60;
const LONG_BREAK_S: u64 = 30 * 60;

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let mut away_for: Option<u64> = None;
        loop {
            std::thread::sleep(Duration::from_secs(5));
            let idle = if std::env::var_os("AURABREAK_TEST_AWAKE").is_some() { 0 } else { idle_seconds() };
            let state = app.state::<AppState>();

            if idle >= AWAY_THRESHOLD_S {
                if let Some(longest) = away_for.as_mut() {
                    *longest = idle;
                } else {
                    // A guided session keeps you off the keyboard too. Only Focus counts as away.
                    let mut engine = state.engine.lock();
                    if engine.state == EngineState::Focus {
                        engine.state = EngineState::Away;
                        away_for = Some(idle);
                        let _ = app.emit("engine://away", idle);
                    }
                }
            } else if let Some(gap) = away_for.take() {
                // Returned to the keyboard — classify and log the gap.
                let bt = if gap >= LONG_BREAK_S {
                    crate::break_engine::BreakType::Long
                } else {
                    crate::break_engine::BreakType::Short
                };
                let db = state.db.lock();
                let _ = db.insert_break_event(
                    if gap >= LONG_BREAK_S { "long" } else { "short" },
                    "auto", None, Some("Away from desk"), "away",
                );
                drop(db);
                // A long auto-gap counts as a real recovery — no skip penalty.
                state.engine.lock().end_break(bt, gap >= LONG_BREAK_S);
                let _ = app.emit("engine://resumed", gap);
            }
        }
    });
}

/// Seconds since the last keyboard/mouse input, system-wide.
fn idle_seconds() -> u64 {
    #[cfg(windows)]
    {
        use windows::Win32::System::SystemInformation::GetTickCount;
        use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
        unsafe {
            let mut info = LASTINPUTINFO {
                cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
                dwTime: 0,
            };
            if GetLastInputInfo(&mut info).as_bool() {
                let now = GetTickCount();
                return ((now.wrapping_sub(info.dwTime)) / 1000) as u64;
            }
        }
    }
    0
}
