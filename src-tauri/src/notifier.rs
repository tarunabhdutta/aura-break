// Gentle Notifier — system tray + the Tier 1->4 escalation ladder.
//   Tier 1: chime + a spoken line
//   Tier 2: floating mini HUD with countdown
//   Tier 3: full-screen guided break
//   Tier 4: lockout (opt-in, after 4h unbroken work)
use crate::break_engine::{BreakType, EngineState};
use crate::content::Protocol;
use crate::{audio_player, content, window_watcher, AppState};
use std::time::Duration;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder,
};

pub fn install_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open dashboard", true, None::<&str>)?;
    let start = MenuItem::with_id(app, "start_now", "Start break now", true, None::<&str>)?;
    let snooze = MenuItem::with_id(app, "snooze", "Snooze 5 min", true, None::<&str>)?;
    let log_break = MenuItem::with_id(app, "log_break", "Log a break\u{2026}", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause", "Pause AURA BREAK", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &start, &snooze, &log_break, &pause, &quit])?;

    let pause_item = pause.clone();
    TrayIconBuilder::with_id("aura-tray")
        .icon(ring_icon(1.0))
        .menu(&menu)
        .tooltip("AURA BREAK")
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle(), "dashboard");
            }
        })
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "open" => show_main(app, "dashboard"),
            "start_now" => {
                let app = app.clone();
                std::thread::spawn(move || start_now(&app, BreakType::Short, None, None));
            }
            "snooze" => {
                let state = app.state::<AppState>();
                let pending = state.engine.lock().active_break_id;
                match pending {
                    Some(id) if id > 0 => {
                        let _ = self::snooze(app, id, 5);
                    }
                    _ => state.engine.lock().postpone(5 * 60),
                }
            }
            "log_break" => show_main(app, "log-break"),
            "pause" => {
                let state = app.state::<AppState>();
                let mut engine = state.engine.lock();
                engine.paused = !engine.paused;
                let text = if engine.paused { "Resume AURA BREAK" } else { "Pause AURA BREAK" };
                let _ = pause_item.set_text(text);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

/// Refresh the tray ring and tooltip. `left` runs 1.0 (just reset) to 0.0 (due).
pub fn update_tray(app: &AppHandle, next_in_s: i64, left: f64, paused: bool) {
    if let Some(tray) = app.tray_by_id("aura-tray") {
        let _ = tray.set_icon(Some(ring_icon(left)));
        let tip = if paused {
            "AURA BREAK: paused".to_string()
        } else {
            format!("AURA BREAK: next break in {} min", (next_in_s + 59) / 60)
        };
        let _ = tray.set_tooltip(Some(tip));
    }
}

/// A 32 px progress ring, drawn here so it needs no image files.
fn ring_icon(left: f64) -> Image<'static> {
    const S: usize = 32;
    let mut rgba = vec![0u8; S * S * 4];
    let c = (S as f64 - 1.0) / 2.0;
    let left = left.clamp(0.0, 1.0);
    for y in 0..S {
        for x in 0..S {
            let (dx, dy) = (x as f64 - c, y as f64 - c);
            let r = (dx * dx + dy * dy).sqrt();
            let cover = (2.6 - (r - 12.2).abs()).clamp(0.0, 1.0);
            if cover <= 0.0 {
                continue;
            }
            // Clockwise from twelve o'clock.
            let turn = (dx.atan2(-dy) / std::f64::consts::TAU).rem_euclid(1.0);
            let (cr, cg, cb) = if turn <= left { (0x4f, 0xd1, 0xc5) } else { (0x3a, 0x44, 0x4f) };
            let i = (y * S + x) * 4;
            rgba[i] = cr;
            rgba[i + 1] = cg;
            rgba[i + 2] = cb;
            rgba[i + 3] = (cover * 255.0) as u8;
        }
    }
    Image::new_owned(rgba, S as u32, S as u32)
}

pub fn show_main(app: &AppHandle, route: &str) {
    use tauri::Emitter;
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        let _ = app.emit("ui://navigate", route);
    }
}

/// Entry point from the scheduler when a break comes due. The engine has
/// already left Focus, so this fires once per break, not once per second.
/// Applies Flow Guard, then begins the escalation ladder.
pub fn queue_break(
    app: &AppHandle,
    bt: BreakType,
    protocol: &'static Protocol,
    critical: bool,
    line: Option<&'static str>,
) {
    // Flow Guard: a non-critical break may be deferred ONCE (<=90s) if a
    // DCC app is fullscreen with recent input. Critical never defers.
    if !critical && window_watcher::in_creative_flow() {
        log::info!("Flow Guard: deferring {} break 90s", protocol.id);
        let app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_secs(90));
            // Second pass ignores Flow Guard so we never defer indefinitely.
            escalate(&app, bt, protocol, line);
        });
        return;
    }
    escalate(app, bt, protocol, line);
}

/// A break offered by a detector (render mode). Ignored unless the user is in Focus.
pub fn offer_break(
    app: &AppHandle,
    bt: BreakType,
    protocol: &'static Protocol,
    line: Option<&'static str>,
) {
    {
        let state = app.state::<AppState>();
        let mut engine = state.engine.lock();
        if engine.state != EngineState::Focus {
            return;
        }
        engine.begin_break(bt, protocol.id.to_string(), -1);
    }
    queue_break(app, bt, protocol, false, line);
}

fn escalate(
    app: &AppHandle,
    bt: BreakType,
    protocol: &'static Protocol,
    line: Option<&'static str>,
) {
    let state = app.state::<AppState>();
    let (break_id, intensity) = {
        let db = state.db.lock();
        let id = db
            .insert_break_event(break_type_str(bt), "engine", Some(protocol.id), None, "queued")
            .unwrap_or(-1);
        (id, db.get_setting("intensity").unwrap_or_else(|| "firm".into()))
    };
    state.engine.lock().active_break_id = Some(break_id);

    // Tier 1 — chime, then a spoken line once the strike has rung.
    play_cue(app, bt);
    let line = line.unwrap_or(if bt == BreakType::WindDown { "winddown_encourage" } else { "say_break_due" });

    // Coaching style sets how hard the ladder climbs.
    let (to_hud, to_full) = match intensity.as_str() {
        "drill-sergeant" => (4, 8),
        _ => (8, 15),
    };

    // Escalation watcher: if the user neither starts nor dismisses, climb.
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1500));
        audio_player::play_voice(&app, line);
        std::thread::sleep(Duration::from_secs(to_hud));
        if break_still_pending(&app, break_id) {
            open_hud(&app, protocol, break_id, bt);
        }
        // Gentle coaching stops at the floating card.
        if intensity == "gentle" {
            return;
        }
        std::thread::sleep(Duration::from_secs(to_full));
        if break_still_pending(&app, break_id) {
            start_now(&app, bt, Some(protocol), Some(break_id));
        }
        // Tier 4 — lockout, only if enabled and 4h+ unbroken.
        std::thread::sleep(Duration::from_secs(20));
        if break_still_active(&app, break_id) {
            let st = app.state::<AppState>();
            let lockout = st
                .db
                .lock()
                .get_setting("lockout_enabled")
                .map(|v| v == "true")
                .unwrap_or(false);
            let eligible = st.engine.lock().lockout_eligible(lockout);
            if eligible {
                lockout_mouse(Duration::from_secs(90));
            }
        }
    });
}

fn break_status(app: &AppHandle, break_id: i64) -> String {
    let state = app.state::<AppState>();
    let db = state.db.lock();
    db.conn()
        .query_row("SELECT status FROM break_events WHERE id=?1", [break_id], |r| {
            r.get::<_, String>(0)
        })
        .unwrap_or_default()
}

fn break_still_pending(app: &AppHandle, break_id: i64) -> bool {
    break_status(app, break_id) == "queued"
}

fn break_still_active(app: &AppHandle, break_id: i64) -> bool {
    break_status(app, break_id) == "active"
}

/// Open the guided session. Creates the break event unless one is passed in.
/// Picks a protocol when none is named.
pub fn start_now(
    app: &AppHandle,
    bt: BreakType,
    protocol: Option<&'static Protocol>,
    break_id: Option<i64>,
) -> (i64, &'static str) {
    let state = app.state::<AppState>();
    let protocol = protocol.unwrap_or_else(|| crate::scheduler::choose_protocol(&state, None));
    let id = {
        let db = state.db.lock();
        match break_id.filter(|id| *id > 0) {
            Some(id) => {
                let _ = db.conn().execute(
                    "UPDATE break_events SET status='active', started_at=datetime('now') WHERE id=?1",
                    [id],
                );
                id
            }
            None => db
                .insert_break_event(break_type_str(bt), "manual", Some(protocol.id), None, "active")
                .unwrap_or(-1),
        }
    };
    state.engine.lock().begin_break(bt, protocol.id.to_string(), id);
    close_window(app, "hud");
    open_fullscreen(app, protocol, id, bt);
    (id, protocol.id)
}

/// Push a pending or running break back. Returns false when none are left.
pub fn snooze(app: &AppHandle, break_id: i64, minutes: i64) -> bool {
    let state = app.state::<AppState>();
    if !state.engine.lock().snooze(minutes * 60) {
        return false;
    }
    let _ = state.db.lock().conn().execute(
        "UPDATE break_events SET status='snoozed', snooze_count=snooze_count+1 WHERE id=?1",
        [break_id],
    );
    audio_player::stop_voice();
    close_window(app, "hud");
    close_window(app, "break");
    true
}

pub fn close_window(app: &AppHandle, label: &str) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.destroy();
    }
}

fn test_windowed() -> bool {
    std::env::var_os("AURABREAK_TEST_WINDOWED").is_some()
}

fn open_hud(app: &AppHandle, protocol: &Protocol, break_id: i64, bt: BreakType) {
    close_window(app, "hud");
    let url = format!(
        "index.html#/hud?p={}&b={}&t={}",
        protocol.id,
        break_id,
        break_type_str(bt)
    );
    let _ = WebviewWindowBuilder::new(app, "hud", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .inner_size(360.0, 170.0)
        .position(40.0, 40.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(!test_windowed())
        .skip_taskbar(true)
        .build();
}

fn open_fullscreen(app: &AppHandle, protocol: &Protocol, break_id: i64, bt: BreakType) {
    close_window(app, "break");
    let url = format!(
        "index.html#/break?p={}&b={}&t={}",
        protocol.id,
        break_id,
        break_type_str(bt)
    );
    let windowed = test_windowed();
    let _ = WebviewWindowBuilder::new(app, "break", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .inner_size(1100.0, 760.0)
        .fullscreen(!windowed)
        .always_on_top(!windowed)
        .focused(!windowed)
        .skip_taskbar(true)
        .build();
}

/// A meal or yoga reminder: chime, spoken line, small card to mark it done.
pub fn anchor_card(app: &AppHandle, kind: &str, label: &str, urgent: bool) {
    audio_player::play_cue(app, "chime_soft");
    let line = if urgent { "say_window_closing".to_string() } else { format!("say_{kind}") };
    let app2 = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1500));
        audio_player::play_voice(&app2, &line);
    });
    close_window(app, "anchor");
    let url = format!(
        "index.html#/hud?anchor={}&label={}&urgent={}",
        kind,
        label.replace(' ', "%20"),
        urgent as u8
    );
    let _ = WebviewWindowBuilder::new(app, "anchor", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .inner_size(360.0, 150.0)
        .position(40.0, 230.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(!test_windowed())
        .skip_taskbar(true)
        .build();
}

/// Start a protocol's voice and its background together.
pub fn session_audio(app: &AppHandle, protocol: &Protocol) {
    let state = app.state::<AppState>();
    let choice = state.db.lock().get_setting("ambient").unwrap_or_else(|| "auto".into());
    let ambient = match choice.as_str() {
        "none" => None,
        "auto" => Some(content::auto_ambient(protocol)),
        other => Some(other),
    };
    audio_player::set_ambient(app, ambient);
    let voice = protocol.vo_asset.trim_start_matches("vo/").trim_end_matches(".ogg");
    audio_player::play_voice(app, voice);
}

pub fn stop_session_audio(app: &AppHandle) {
    audio_player::stop_voice();
    audio_player::set_ambient(app, None);
}

fn play_cue(app: &AppHandle, bt: BreakType) {
    let name = match bt {
        BreakType::Micro => "bowl",
        BreakType::WindDown => "chime_soft",
        _ => "bell",
    };
    audio_player::play_cue(app, name);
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

pub fn break_type_str(bt: BreakType) -> &'static str {
    match bt {
        BreakType::Micro => "micro",
        BreakType::Short => "short",
        BreakType::Long => "long",
        BreakType::Meal => "meal",
        BreakType::WindDown => "winddown",
    }
}
