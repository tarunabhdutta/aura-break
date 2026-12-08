// The 1 Hz heartbeat. Drives the Break Engine, samples the Strain Index
// once a minute, and enforces the editable-but-mandatory routine anchors.
use crate::break_engine::EngineState;
use crate::{circadian, content, AppState};
use chrono::{Local, Timelike};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

/// A meal/yoga anchor. Time is user-editable within a window, but
/// `mandatory` rows can never be removed and must be honored each day.
#[derive(Debug, Clone, serde::Serialize)]
pub struct RoutineAnchor {
    pub id: i64,
    pub kind: String,
    pub label: String,
    pub start_min: i32,       // effective start (user_min or default_min)
    pub window_start_min: i32,
    pub window_end_min: i32,
    pub min_duration_s: i32,
    pub mandatory: bool,
    pub requires_confirm: bool,
    pub enabled: bool,
    pub done_today: bool,
}

pub fn start_tick(app: AppHandle) {
    std::thread::spawn(move || {
        let mut second: u64 = 0;
        loop {
            std::thread::sleep(Duration::from_secs(1));
            second += 1;
            tick(&app, second);
        }
    });
}

fn tick(app: &AppHandle, second: u64) {
    let state = app.state::<AppState>();

    // --- per-minute: sample strain, check anchors -------------------
    if second % 60 == 0 {
        sample_strain(app, &state);
        check_anchors(app, &state);
        log_focus(&state);
    }

    // --- water reminders: counts focus time, asks at a steady rhythm --
    crate::hydration::tick(app, second);

    // --- circadian context ------------------------------------------
    let (lat, lon, tz, wd_start) = {
        let db = state.db.lock();
        let (lat, lon, tz) = circadian::resolve_location(
            db.get_setting("city_lat").and_then(|v| v.parse().ok()),
            db.get_setting("city_lon").and_then(|v| v.parse().ok()),
            db.get_setting("tz_offset_min").and_then(|v| v.parse().ok()),
        );
        (
            lat,
            lon,
            tz,
            parse_hhmm(&db.get_setting("wind_down_start").unwrap_or_default()).unwrap_or(90),
        )
    };
    let cycle = state.db.lock().get_setting("cycle_mode").unwrap_or_default();
    state.engine.lock().set_cycle(cycle_focus_minutes(&cycle));
    let micro = state.db.lock().get_setting("micro_interval_min").and_then(|v| v.parse::<i64>().ok()).unwrap_or(20);
    state.engine.lock().set_micro(micro);
    let phase = circadian::current_phase(lat, lon, tz, wd_start);

    // --- drive the engine -------------------------------------------
    let decision = {
        let mut engine = state.engine.lock();
        match engine.state {
            EngineState::Paused if !engine.paused => engine.state = EngineState::Focus,
            EngineState::Boot => engine.state = EngineState::Focus,
            _ => {}
        }
        if matches!(engine.state, EngineState::Focus | EngineState::Paused) {
            engine.tick_focus(phase)
        } else {
            None
        }
    };

    if let Some(dec) = decision {
        let protocol = choose_protocol(&state, Some(dec.critical_reason));
        // The engine leaves Focus here, so this break is decided exactly once.
        state.engine.lock().begin_break(dec.break_type, protocol.id.to_string(), -1);

        // Flow Guard: non-critical breaks may be deferred once if a DCC app
        // is fullscreen with recent input. Critical breaks are never deferred.
        crate::notifier::queue_break(app, dec.break_type, protocol, dec.is_critical(), None);
    }

    // --- emit a 1 Hz tick to the UI ---------------------------------
    let snapshot = {
        let engine = state.engine.lock();
        let strain = state.strain.lock();
        crate::break_engine::EngineSnapshot {
            state: engine.state,
            next_break_in_s: engine.next_break_in_s(),
            strain_index: strain.current(),
            tier: engine.tier,
            active_protocol: engine.active_protocol.clone(),
            day_phase: phase,
            calibrating: strain.calibrating(),
        }
    };
    let _ = app.emit("engine://tick", &snapshot);

    // --- tray ring ---------------------------------------------------
    if second % 15 == 1 {
        let (left, paused) = {
            let engine = state.engine.lock();
            (snapshot.next_break_in_s as f64 / engine.block_target_s.max(1) as f64, engine.paused)
        };
        crate::notifier::update_tray(app, snapshot.next_break_in_s, left, paused);
    }

    // --- circadian one-shots ----------------------------------------
    if second % 300 == 0 && circadian::warm_screen_due(lat, lon, tz) {
        let _ = app.emit("circadian://phase", phase);
    }
}

fn sample_strain(app: &AppHandle, state: &AppState) {
    let raw = state.input.drain();
    let sensing = state.db.lock().get_setting("tier1_input").as_deref() != Some("off");
    crate::input_dynamics::set_enabled(sensing);
    if !sensing {
        return;
    }
    let active_app = crate::window_watcher::active_app();
    let switches = crate::window_watcher::switch_count_and_reset();
    let sample = state.strain.lock().ingest(&raw, active_app, switches);
    if let Err(e) = state.db.lock().insert_strain_sample(&sample) {
        log::warn!("strain sample insert failed: {e}");
    }
    let rows = state.strain.lock().baseline_rows();
    let _ = state.db.lock().save_baseline(&rows);
    if sample.strain_index > 65.0 {
        let dominant = state.strain.lock().dominant_fatigue().to_string();
        let _ = app.emit(
            "strain://alert",
            serde_json::json!({ "level": sample.strain_index, "dominant_signal": dominant }),
        );
    }
}

/// Mandatory-anchor enforcement. The user may move a meal/yoga time, but
/// the engine still nudges for it and flags it if the window is missed.
fn check_anchors(app: &AppHandle, state: &AppState) {
    let now = Local::now();
    let mins = (now.hour() * 60 + now.minute()) as i32;
    let anchors = load_anchors(state);

    for a in anchors.iter().filter(|a| a.enabled && !a.done_today) {
        // Gentle reminder at the chosen start time.
        if mins == a.start_min {
            crate::notifier::anchor_card(app, &a.kind, &a.label, false);
        }
        // Mandatory escalation: window is closing and it still isn't logged.
        if mins == a.window_end_min - 15 && a.mandatory {
            crate::notifier::anchor_card(app, &a.kind, &a.label, true);
        }
    }
}

pub fn load_anchors(state: &AppState) -> Vec<RoutineAnchor> {
    let db = state.db.lock();
    let conn = db.conn();
    let mut out = Vec::new();
    let mut stmt = match conn.prepare(
        "SELECT id,kind,label,default_min,user_min,window_start_min,window_end_min,
                min_duration_s,mandatory,requires_confirm,enabled
         FROM routine_anchors ORDER BY default_min",
    ) {
        Ok(s) => s,
        Err(_) => return out,
    };
    let rows = stmt.query_map([], |r| {
        let default_min: i32 = r.get(3)?;
        let user_min: Option<i32> = r.get(4)?;
        Ok(RoutineAnchor {
            id: r.get(0)?,
            kind: r.get(1)?,
            label: r.get(2)?,
            start_min: user_min.unwrap_or(default_min),
            window_start_min: r.get(5)?,
            window_end_min: r.get(6)?,
            min_duration_s: r.get(7)?,
            mandatory: r.get::<_, i64>(8)? != 0,
            requires_confirm: r.get::<_, i64>(9)? != 0,
            enabled: r.get::<_, i64>(10)? != 0,
            done_today: false,
        })
    });
    if let Ok(rows) = rows {
        for a in rows.flatten() {
            let mut a = a;
            a.done_today = anchor_done_today(conn, &a.kind);
            out.push(a);
        }
    }
    out
}

fn anchor_done_today(conn: &rusqlite::Connection, kind: &str) -> bool {
    let table_query = match kind {
        "yoga" => "SELECT count(*) FROM break_events
                    WHERE label='Yoga class' AND date(queued_at,'localtime')=date('now','localtime')
                    AND status IN ('completed','away')",
        _ => "SELECT count(*) FROM meal_log
                WHERE meal_type=?1 AND date(ts,'localtime')=date('now','localtime')",
    };
    if kind == "yoga" {
        conn.query_row(table_query, [], |r| r.get::<_, i64>(0))
            .map(|n| n > 0).unwrap_or(false)
    } else {
        conn.query_row(table_query, [kind], |r| r.get::<_, i64>(0))
            .map(|n| n > 0).unwrap_or(false)
    }
}

/// Validate a user edit to an anchor time — keeps it inside its window so
/// a mandatory routine item can be moved but never effectively skipped.
pub fn clamp_anchor_time(new_min: i32, window_start: i32, window_end: i32, duration_s: i32)
    -> i32
{
    let latest_start = window_end - duration_s / 60;
    new_min.clamp(window_start, latest_start.max(window_start))
}

/// Choose what to offer next, from the time of day, strain and body limits.
/// `reason` is "eye" or "lumbar" for a critical break.
pub fn choose_protocol(state: &AppState, reason: Option<&str>) -> &'static content::Protocol {
    let (lat, lon, tz, wd_start, limitations, recent, main_index) = {
        let db = state.db.lock();
        let (lat, lon, tz) = circadian::resolve_location(
            db.get_setting("city_lat").and_then(|v| v.parse().ok()),
            db.get_setting("city_lon").and_then(|v| v.parse().ok()),
            db.get_setting("tz_offset_min").and_then(|v| v.parse().ok()),
        );
        let wd = parse_hhmm(&db.get_setting("wind_down_start").unwrap_or_default()).unwrap_or(90);
        let limits = db.get_setting("limitations").unwrap_or_default();
        let limits: Vec<String> = serde_json::from_str(&limits).unwrap_or_default();
        // What was offered lately (newest first), and how many main breaks the engine has offered.
        let recent: Vec<String> = db
            .conn()
            .prepare("SELECT protocol_id FROM break_events WHERE protocol_id IS NOT NULL ORDER BY id DESC LIMIT 16")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().collect()))
            .unwrap_or_default();
        let main_index: i64 = db
            .conn()
            .query_row("SELECT count(*) FROM break_events WHERE source='engine' AND break_type!='micro'", [], |r| r.get(0))
            .unwrap_or(0);
        (lat, lon, tz, wd, limits, recent, main_index)
    };
    let strain = state.strain.lock().current();
    content::select(
        circadian::current_phase(lat, lon, tz, wd_start),
        Local::now().hour() as u8,
        strain,
        reason == Some("eye"),
        reason == Some("lumbar"),
        &limitations,
        &recent.iter().map(String::as_str).collect::<Vec<_>>(),
        main_index as u64,
    )
}

/// Minutes of focus before a break, for each cycle offered in Settings.
fn cycle_focus_minutes(mode: &str) -> i64 {
    match mode {
        "25_5" => 25,
        "90_20" => 90,
        _ => 52,
    }
}

fn log_focus(state: &AppState) {
    let seconds = state.engine.lock().take_unlogged_focus();
    if seconds > 0 {
        let db = state.db.lock();
        let cycle = db.get_setting("cycle_mode").unwrap_or_default();
        let _ = db.add_focus(seconds, &cycle);
    }
}

fn parse_hhmm(s: &str) -> Option<i32> {
    let (h, m) = s.split_once(':')?;
    Some(h.parse::<i32>().ok()? * 60 + m.parse::<i32>().ok()?)
}
