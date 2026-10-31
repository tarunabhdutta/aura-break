// Gentle Notifier — system tray + the Tier 1->4 escalation ladder.
//   Tier 1: screen-edge glow + soft chime
//   Tier 2: floating mini HUD with countdown
//   Tier 3: full-screen guided break
//   Tier 4: lockout (opt-in, after 4h unbroken work)
use crate::break_engine::BreakType;
use crate::content::Protocol;
use crate::{audio_player, window_watcher, AppState};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};

pub fn install_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open dashboard", true, None::<&str>)?;
    let start = MenuItem::with_id(app, "start_now", "Start break now", true, None::<&str>)?;
    let snooze = MenuItem::with_id(app, "snooze", "Snooze 5 min", true, None::<&str>)?;
    let log_break = MenuItem::with_id(app, "log_break", "Log a break\u{2026}", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause", "Pause AURA BREAK", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &start, &snooze, &log_break, &pause, &quit])?;

    TrayIconBuilder::with_id("aura-tray")
        .menu(&menu)
        .tooltip("AURA BREAK")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app, "dashboard"),
            "start_now" => {
                let _ = app.emit("ui://request-break", ());
            }
            "snooze" => {
                let _ = app.emit("ui://snooze", 5);
            }
            "log_break" => show_main(app, "log-break"),
            "pause" => {
                let _ = app.emit("ui://toggle-pause", ());
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

fn show_main(app: &AppHandle, route: &str) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
        let _ = app.emit("ui://navigate", route);
    }
}

/// Entry point from the scheduler when a break comes due.
/// Applies Flow Guard, then begins the escalation ladder on its own thread.
pub fn queue_break(app: &AppHandle, bt: BreakType, protocol: &'static Protocol, critical: bool) {
    // Flow Guard: a non-critical break may be deferred ONCE (<=90s) if a
    // DCC app is fullscreen with recent input. Critical never defers.
    if !critical && window_watcher::in_creative_flow() {
        log::info!("Flow Guard: deferring {} break 90s", protocol.id);
        let app = app.clone();
        let pid = protocol.id;
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_secs(90));
            let p = crate::content::find(pid);
            // Second pass ignores Flow Guard so we never defer indefinitely.
            escalate(&app, bt, p, false);
        });
        return;
    }
    escalate(app, bt, protocol, critical);
}

fn escalate(app: &AppHandle, bt: BreakType, protocol: &'static Protocol, critical: bool) {
    let state = app.state::<AppState>();
    let break_id = {
        let db = state.db.lock();
        db.insert_break_event(
            break_type_str(bt),
            "engine",
            Some(protocol.id),
            None,
            "queued",
        )
        .unwrap_or(-1)
    };

    // Tier 1 — edge glow + chime.
    play_cue(app, bt);
    let _ = app.emit(
        "notify://show",
        serde_json::json!({
            "tier": if critical { 2 } else { 1 },
            "protocol_id": protocol.id,
            "protocol_name": protocol.name,
            "break_id": break_id,
            "break_type": break_type_str(bt),
            "critical": critical,
            "mechanism": protocol.mechanism,
            "contraindication": protocol.contraindication,
            "duration_s": protocol.duration_s,
        }),
    );

    // Escalation watcher: if the user neither starts nor dismisses, climb.
    let app = app.clone();
    std::thread::spawn(move || {
        // Tier 2 after 8s.
        std::thread::sleep(Duration::from_secs(8));
        if break_still_pending(&app, break_id) {
            let _ = app.emit("notify://escalate", serde_json::json!({"tier": 2, "break_id": break_id}));
            open_hud(&app, protocol, break_id);
        }
        // Tier 3 after a further 15s.
        std::thread::sleep(Duration::from_secs(15));
        if break_still_pending(&app, break_id) {
            let _ = app.emit("notify://escalate", serde_json::json!({"tier": 3, "break_id": break_id}));
            open_fullscreen(&app, protocol, break_id);
        }
        // Tier 4 — lockout, only if enabled and 4h+ unbroken.
        std::thread::sleep(Duration::from_secs(20));
        if break_still_pending(&app, break_id) {
            let st = app.state::<AppState>();
            let lockout = st
                .db
                .lock()
                .get_setting("lockout_enabled")
                .map(|v| v == "true")
                .unwrap_or(false);
            if st.engine.lock().lockout_eligible(lockout) {
                let _ = app.emit("notify://escalate", serde_json::json!({"tier": 4, "break_id": break_id}));
                lockout_mouse(Duration::from_secs(90));
            }
        }
    });
}

fn break_still_pending(app: &AppHandle, break_id: i64) -> bool {
    let state = app.state::<AppState>();
    let db = state.db.lock();
    db.conn()
        .query_row(
            "SELECT status FROM break_events WHERE id=?1",
            [break_id],
            |r| r.get::<_, String>(0),
        )
        .map(|s| s == "queued")
        .unwrap_or(false)
}

fn open_hud(app: &AppHandle, protocol: &Protocol, break_id: i64) {
    let url = format!("index.html#/hud?p={}&b={}", protocol.id, break_id);
    let _ = WebviewWindowBuilder::new(app, "hud", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .inner_size(360.0, 150.0)
        .position(40.0, 40.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .build();
}

fn open_fullscreen(app: &AppHandle, protocol: &Protocol, break_id: i64) {
    if let Some(hud) = app.get_webview_window("hud") {
        let _ = hud.close();
    }
    let url = format!("index.html#/break?p={}&b={}", protocol.id, break_id);
    let _ = WebviewWindowBuilder::new(app, "break", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .fullscreen(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .build();
}

fn play_cue(app: &AppHandle, bt: BreakType) {
    if let Ok(dir) = app.path().resource_dir() {
        let file = match bt {
            BreakType::Micro => "assets/cues/bowl.wav",
            BreakType::WindDown => "assets/cues/chime_soft.wav",
            _ => "assets/cues/bell.wav",
        };
        audio_player::play_oneshot(&dir.join(file));
    }
}

fn lockout_mouse(duration: Duration) {
    #[cfg(windows)]
    {
        use windows::Win32::UI::Input::KeyboardAndMouse::BlockInput;
        unsafe {
            let _ = BlockInput(true);
            std::thread::sleep(duration);
            let _ = BlockInput(false);
        }
    }
    #[cfg(not(windows))]
    let _ = duration;
}

fn break_type_str(bt: BreakType) -> &'static str {
    match bt {
        BreakType::Micro => "micro",
        BreakType::Short => "short",
        BreakType::Long => "long",
        BreakType::Meal => "meal",
        BreakType::WindDown => "winddown",
    }
}
