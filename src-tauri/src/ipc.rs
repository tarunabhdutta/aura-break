// IPC contract — Tauri commands exposed to the React frontend.
// Every command is local; nothing here can reach a network.
use crate::break_engine::{BreakType, EngineSnapshot, EngineState};
use crate::{audio_player, circadian, content, notifier, scheduler, AppState};
use serde_json::{json, Value};
use tauri::{AppHandle, State};

type R<T> = Result<T, String>;
fn e<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

// ---- engine ---------------------------------------------------------
#[tauri::command]
pub fn get_engine_state(state: State<AppState>) -> R<EngineSnapshot> {
    let engine = state.engine.lock();
    let strain = state.strain.lock();
    let db = state.db.lock();
    let (lat, lon, tz) = circadian::resolve_location(
        db.get_setting("city_lat").and_then(|v| v.parse().ok()),
        db.get_setting("city_lon").and_then(|v| v.parse().ok()),
        db.get_setting("tz_offset_min").and_then(|v| v.parse().ok()),
    );
    Ok(EngineSnapshot {
        state: engine.state,
        next_break_in_s: engine.next_break_in_s(),
        strain_index: strain.current(),
        tier: engine.tier,
        active_protocol: engine.active_protocol.clone(),
        day_phase: circadian::current_phase(lat, lon, tz, 90),
        calibrating: strain.calibrating(),
    })
}

// Window-opening commands run off the main thread (async), or WebView2 deadlocks.
#[tauri::command(async)]
pub fn start_break_now(
    app: AppHandle,
    break_type: Option<String>,
    protocol_id: Option<String>,
    break_id: Option<i64>,
) -> R<Value> {
    let bt = parse_break_type(break_type.as_deref().unwrap_or("short"));
    let protocol = protocol_id.as_deref().map(content::find);
    let (id, pid) = notifier::start_now(&app, bt, protocol, break_id);
    Ok(json!({ "break_id": id, "protocol_id": pid }))
}

#[tauri::command(async)]
pub fn snooze_break(app: AppHandle, break_id: i64, minutes: i64) -> R<Value> {
    let ok = notifier::snooze(&app, break_id, minutes);
    if ok {
        log::info!("break snoozed {minutes}m");
    }
    Ok(json!({ "ok": ok }))
}

/// The type a break was filed under decides which clocks it resets.
fn filed_type(state: &AppState, break_id: i64) -> BreakType {
    let db = state.db.lock();
    let t: String = db
        .conn()
        .query_row("SELECT break_type FROM break_events WHERE id=?1", [break_id], |r| r.get(0))
        .unwrap_or_default();
    parse_break_type(&t)
}

#[tauri::command(async)]
pub fn skip_break(app: AppHandle, state: State<AppState>, break_id: i64, reason: String) -> R<Value> {
    let bt = filed_type(&state, break_id);
    state.db.lock().record_skip(break_id, &reason).map_err(e)?;
    state.engine.lock().end_break(bt, false);
    notifier::stop_session_audio(&app);
    notifier::close_window(&app, "hud");
    notifier::close_window(&app, "break");
    Ok(json!({ "ok": true }))
}

#[tauri::command(async)]
pub fn complete_break(
    app: AppHandle,
    state: State<AppState>,
    break_id: i64,
    duration_s: i64,
    helpful: Option<i64>,
) -> R<Value> {
    let bt = filed_type(&state, break_id);
    state
        .db
        .lock()
        .finish_break_event(break_id, "completed", duration_s, helpful)
        .map_err(e)?;
    // Eye micro-breaks don't reset the 4h lockout clock; longer breaks do.
    let real = !matches!(bt, BreakType::Micro);
    state.engine.lock().end_break(bt, real);
    notifier::close_window(&app, "break");
    Ok(json!({ "ok": true }))
}

/// A break window closed without Skip or Finish (Alt+F4) still ends its break.
pub fn break_window_gone(app: &AppHandle) {
    use tauri::Manager;
    notifier::stop_session_audio(app);
    let state = app.state::<AppState>();
    let open = {
        let engine = state.engine.lock();
        match engine.state {
            EngineState::Focus | EngineState::Paused | EngineState::Boot | EngineState::Away => None,
            _ => engine.active_break_id,
        }
    };
    if let Some(id) = open {
        let bt = filed_type(&state, id);
        let _ = state.db.lock().record_skip(id, "window_closed");
        state.engine.lock().end_break(bt, false);
    }
}

// ---- session audio ----------------------------------------------------
#[tauri::command]
pub fn start_session_audio(app: AppHandle, protocol_id: String) -> R<Value> {
    notifier::session_audio(&app, content::find(&protocol_id));
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn stop_session_audio(app: AppHandle) -> R<Value> {
    notifier::stop_session_audio(&app);
    Ok(json!({ "ok": true }))
}

/// The session ran its full length: closing chime and a kind word.
#[tauri::command]
pub fn finish_session_audio(app: AppHandle) -> R<Value> {
    notifier::stop_session_audio(&app);
    audio_player::play_cue(&app, "chime_up");
    let later = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(1800));
        audio_player::play_voice(&later, "say_done");
    });
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn play_word(app: AppHandle, word: String) -> R<Value> {
    audio_player::play_word(&app, &word);
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn play_sfx(app: AppHandle, name: String) -> R<Value> {
    audio_player::play_sfx(&app, &name);
    Ok(json!({ "ok": true }))
}

/// Settings: hear a background sound. `None` stops it.
#[tauri::command]
pub fn preview_ambient(app: AppHandle, name: Option<String>) -> R<Value> {
    audio_player::set_ambient(&app, name.as_deref());
    Ok(json!({ "ok": true }))
}

/// The dashboard plays the valley theme while it is on screen, if the user switched it on.
#[tauri::command]
pub fn set_valley_music(app: AppHandle, state: State<AppState>, on: bool) -> R<Value> {
    let enabled = state.db.lock().get_setting("valley_music").as_deref() == Some("on");
    audio_player::set_valley(&app, on && enabled);
    Ok(json!({ "ok": true }))
}

// ---- meal + yoga cards --------------------------------------------------
#[tauri::command(async)]
pub fn anchor_done(app: AppHandle, state: State<AppState>, kind: String) -> R<Value> {
    if kind == "yoga" {
        let db = state.db.lock();
        db.insert_break_event("long", "scheduled", None, Some("Yoga class"), "completed")
            .map_err(e)?;
    } else {
        state.db.lock().log_meal(&kind, true).map_err(e)?;
    }
    audio_player::stop_voice();
    notifier::close_window(&app, "anchor");
    Ok(json!({ "ok": true }))
}

#[tauri::command(async)]
pub fn close_anchor(app: AppHandle) -> R<Value> {
    audio_player::stop_voice();
    notifier::close_window(&app, "anchor");
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn log_manual_break(
    state: State<AppState>,
    label: String,
    start: Option<String>,
    end: Option<String>,
) -> R<Value> {
    let db = state.db.lock();
    let id = db
        .insert_break_event("short", "manual", None, Some(&label), "completed")
        .map_err(e)?;
    let minutes = start.and_then(|v| v.parse::<i64>().ok()).or(end.and_then(|v| v.parse::<i64>().ok()));
    if let Some(m) = minutes {
        db.finish_break_event(id, "completed", m * 60, None).map_err(e)?;
    }
    drop(db);
    // A break you took on your own counts: the clocks restart from now.
    let mut engine = state.engine.lock();
    if engine.state == EngineState::Focus {
        engine.end_break(BreakType::Short, true);
    }
    Ok(json!({ "break_id": id, "label": label }))
}

// ---- trackers -------------------------------------------------------
#[tauri::command]
pub fn log_hydration(state: State<AppState>, glasses: i64) -> R<Value> {
    let total = state.db.lock().log_hydration(glasses).map_err(e)?;
    if glasses > 0 {
        crate::hydration::reset(); // a glass drunk anywhere restarts the countdown
    }
    Ok(json!({ "total_today": total }))
}

/// "I drank a glass" on the water card: log it, restart the countdown, close the card.
#[tauri::command(async)]
pub fn water_drank(app: AppHandle, state: State<AppState>) -> R<Value> {
    let total = state.db.lock().log_hydration(1).map_err(e)?;
    crate::hydration::reset();
    notifier::close_window(&app, "water");
    Ok(json!({ "total_today": total }))
}

/// "Later" on the water card: the card returns in about 15 minutes of work.
#[tauri::command(async)]
pub fn water_later(app: AppHandle) -> R<Value> {
    crate::hydration::later(&app);
    notifier::close_window(&app, "water");
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn get_water_status(state: State<AppState>) -> R<Value> {
    let s = crate::hydration::status(&state);
    Ok(json!({ "on": s.on, "glasses": s.glasses, "goal": s.goal, "next_in_min": s.next_in_min }))
}

#[tauri::command]
pub fn log_meal(state: State<AppState>, meal_type: String, on_time: Option<bool>) -> R<Value> {
    state
        .db
        .lock()
        .log_meal(&meal_type, on_time.unwrap_or(true))
        .map_err(e)?;
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn submit_energy(state: State<AppState>, energy: i64, flow: Option<i64>) -> R<Value> {
    state.db.lock().log_energy(energy, flow).map_err(e)?;
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn submit_mood(state: State<AppState>, mood: String, note: Option<String>) -> R<Value> {
    state.db.lock().log_mood(&mood, note.as_deref()).map_err(e)?;
    Ok(json!({ "ok": true }))
}

// ---- journey --------------------------------------------------------
// Lanterns only ever add up: every completed break, for good.
#[tauri::command]
pub fn get_journey(state: State<AppState>) -> R<Value> {
    let db = state.db.lock();
    let conn = db.conn();
    let total: i64 = conn
        .query_row("SELECT count(*) FROM break_events WHERE status='completed'", [], |r| r.get(0))
        .unwrap_or(0);
    let days_active: i64 = conn
        .query_row(
            "SELECT count(DISTINCT date(queued_at,'localtime')) FROM break_events WHERE status='completed'",
            [], |r| r.get(0),
        )
        .unwrap_or(0);
    let mut by_realm = serde_json::Map::new();
    let mut stmt = conn
        .prepare(
            "SELECT substr(protocol_id, 1, instr(protocol_id, '.') - 1), count(*) FROM break_events
             WHERE status='completed' AND instr(COALESCE(protocol_id,''), '.') > 0 GROUP BY 1",
        )
        .map_err(e)?;
    let rows = stmt
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
        .map_err(e)?;
    for row in rows.flatten() {
        by_realm.insert(row.0, json!(row.1));
    }
    Ok(json!({ "total": total, "by_realm": by_realm, "days_active": days_active }))
}

// ---- dashboard ------------------------------------------------------
#[tauri::command]
pub fn get_dashboard(state: State<AppState>, range: String) -> R<Value> {
    let db = state.db.lock();
    let conn = db.conn();
    let since = if range == "week" { "-6 days" } else { "0 days" };

    let focus_s: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(duration_s),0) FROM focus_sessions
             WHERE date(started_at,'localtime') >= date('now','localtime',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let taken: i64 = conn
        .query_row(
            "SELECT count(*) FROM break_events
             WHERE status='completed' AND date(queued_at,'localtime') >= date('now','localtime',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let skipped: i64 = conn
        .query_row(
            "SELECT count(*) FROM break_events
             WHERE status='skipped' AND date(queued_at,'localtime') >= date('now','localtime',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let hydration: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(glasses),0) FROM hydration_log
             WHERE date(ts,'localtime') >= date('now','localtime',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let avg_strain: f64 = conn
        .query_row(
            "SELECT COALESCE(AVG(strain_index),0) FROM strain_samples
             WHERE date(ts,'localtime') >= date('now','localtime',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0.0);

    // Insight: break-skip behavior during render exports.
    let insight = if skipped > taken / 2 && skipped > 3 {
        "You skip breaks far more during render exports — try scheduling renders to overlap a planned recovery block."
    } else {
        "Your break compliance looks steady. Keep it up."
    };

    Ok(json!({
        "range": range,
        "focus_seconds": focus_s,
        "breaks_taken": taken,
        "breaks_skipped": skipped,
        "hydration_glasses": hydration,
        "avg_strain": avg_strain,
        "dominant_fatigue": state.strain.lock().dominant_fatigue(),
        "insight": insight,
    }))
}

// ---- settings -------------------------------------------------------
#[tauri::command]
pub fn get_settings(state: State<AppState>) -> R<Value> {
    let db = state.db.lock();
    let mut stmt = db.conn().prepare("SELECT key,value FROM settings").map_err(e)?;
    let map: std::collections::HashMap<String, String> = stmt
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(e)?
        .flatten()
        .collect();
    Ok(json!(map))
}

#[tauri::command]
pub fn update_setting(app: AppHandle, state: State<AppState>, key: String, value: String) -> R<Value> {
    state.db.lock().set_setting(&key, &value).map_err(e)?;
    if key == "voice_volume" || key == "ambient_volume" || key == "sfx_volume" {
        audio_player::apply_levels(&app);
    }
    if key == "tier1_input" {
        crate::input_dynamics::set_enabled(value != "off");
    }
    if key == "autostart" {
        crate::apply_autostart(&app);
    }
    Ok(json!({ "ok": true }))
}

// ---- routine anchors (editable but mandatory) -----------------------
#[tauri::command]
pub fn get_routine_anchors(state: State<AppState>) -> R<Value> {
    Ok(json!(scheduler::load_anchors(&state)))
}

#[tauri::command]
pub fn update_routine_anchor(
    state: State<AppState>,
    id: i64,
    new_start_min: i32,
) -> R<Value> {
    let db = state.db.lock();
    // Read the window so the new time stays inside it — a mandatory item
    // can be moved but never effectively skipped.
    let (ws, we, dur, mandatory): (i32, i32, i32, i64) = db
        .conn()
        .query_row(
            "SELECT window_start_min,window_end_min,min_duration_s,mandatory
             FROM routine_anchors WHERE id=?1",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .map_err(e)?;
    let clamped = scheduler::clamp_anchor_time(new_start_min, ws, we, dur);
    db.conn()
        .execute(
            "UPDATE routine_anchors SET user_min=?2 WHERE id=?1",
            (id, clamped),
        )
        .map_err(e)?;
    Ok(json!({
        "ok": true,
        "applied_min": clamped,
        "clamped": clamped != new_start_min,
        "mandatory": mandatory != 0,
    }))
}

#[tauri::command]
pub fn confirm_yoga_class(state: State<AppState>) -> R<Value> {
    // The 1-hour online yoga class is logged as a known-absence break.
    let db = state.db.lock();
    let id = db
        .insert_break_event("long", "scheduled", None, Some("Yoga class"), "completed")
        .map_err(e)?;
    drop(db);
    state.engine.lock().end_break(BreakType::Long, true);
    Ok(json!({ "break_id": id }))
}

// ---- content / config ----------------------------------------------
#[tauri::command]
pub fn get_content_pack(_filter: Option<String>) -> R<Value> {
    Ok(json!(content::PACK))
}

#[tauri::command]
pub fn recalibrate_strain(state: State<AppState>) -> R<Value> {
    state.strain.lock().recalibrate();
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn export_data(app: AppHandle, state: State<AppState>, format: String) -> R<Value> {
    let dir = crate::db::data_dir().ok_or("no data dir")?;
    let path = dir.join(format!("aura_export.{}", if format == "md" { "md" } else { "csv" }));
    let db = state.db.lock();
    let mut stmt = db
        .conn()
        .prepare("SELECT queued_at,break_type,status,skip_reason FROM break_events ORDER BY queued_at")
        .map_err(e)?;
    let rows: Vec<(String, String, String, Option<String>)> = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))
        .map_err(e)?
        .flatten()
        .collect();
    let mut out = if format == "md" {
        String::from("| Time | Type | Status | Reason |\n|---|---|---|---|\n")
    } else {
        String::from("time,type,status,reason\n")
    };
    for (t, ty, s, reason) in rows {
        let reason = reason.unwrap_or_default();
        if format == "md" {
            out.push_str(&format!("| {t} | {ty} | {s} | {reason} |\n"));
        } else {
            out.push_str(&format!("{t},{ty},{s},{reason}\n"));
        }
    }
    std::fs::write(&path, out).map_err(e)?;
    let _ = app;
    Ok(json!({ "path": path.to_string_lossy() }))
}

// ---- lifecycle ------------------------------------------------------
#[tauri::command]
pub fn pause_app(state: State<AppState>) -> R<Value> {
    state.engine.lock().paused = true;
    Ok(json!({ "state": "Paused" }))
}

#[tauri::command]
pub fn resume_app(state: State<AppState>) -> R<Value> {
    state.engine.lock().paused = false;
    Ok(json!({ "state": "Focus" }))
}

// ---- helpers --------------------------------------------------------
fn parse_break_type(s: &str) -> BreakType {
    match s {
        "micro" => BreakType::Micro,
        "long" => BreakType::Long,
        "meal" => BreakType::Meal,
        "winddown" => BreakType::WindDown,
        _ => BreakType::Short,
    }
}
