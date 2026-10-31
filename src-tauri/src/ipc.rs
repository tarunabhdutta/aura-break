// IPC contract — Tauri commands exposed to the React frontend.
// Every command is local; nothing here can reach a network.
use crate::break_engine::{BreakType, EngineSnapshot};
use crate::{circadian, content, scheduler, AppState};
use serde::Serialize;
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

#[tauri::command]
pub fn start_break_now(state: State<AppState>, break_type: Option<String>) -> R<Value> {
    let bt = parse_break_type(break_type.as_deref().unwrap_or("short"));
    let protocol = content::find("eye.202020");
    let db = state.db.lock();
    let id = db
        .insert_break_event(bt_str(bt), "manual", Some(protocol.id), None, "queued")
        .map_err(e)?;
    drop(db);
    state.engine.lock().begin_break(bt, protocol.id.to_string(), id);
    Ok(json!({ "break_id": id, "protocol_id": protocol.id }))
}

#[tauri::command]
pub fn snooze_break(state: State<AppState>, minutes: i64) -> R<Value> {
    let mut engine = state.engine.lock();
    let ok = engine.snooze();
    let left = crate::break_engine::MAX_SNOOZES.saturating_sub(engine.snoozes_used);
    if ok {
        log::info!("break snoozed {minutes}m");
    }
    Ok(json!({ "ok": ok, "snoozes_left": left }))
}

#[tauri::command]
pub fn skip_break(state: State<AppState>, break_id: i64, reason: String) -> R<Value> {
    state.db.lock().record_skip(break_id, &reason).map_err(e)?;
    state.engine.lock().end_break(BreakType::Micro, false);
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn complete_break(
    state: State<AppState>,
    break_id: i64,
    break_type: String,
    duration_s: i64,
    helpful: Option<i64>,
) -> R<Value> {
    let bt = parse_break_type(&break_type);
    state
        .db
        .lock()
        .finish_break_event(break_id, "completed", duration_s, helpful)
        .map_err(e)?;
    // Eye micro-breaks don't reset the 4h lockout clock; longer breaks do.
    let real = !matches!(bt, BreakType::Micro);
    state.engine.lock().end_break(bt, real);
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub fn log_manual_break(
    state: State<AppState>,
    label: String,
    start: Option<String>,
    end: Option<String>,
) -> R<Value> {
    let _ = (start, end);
    let db = state.db.lock();
    let id = db
        .insert_break_event("short", "manual", None, Some(&label), "completed")
        .map_err(e)?;
    Ok(json!({ "break_id": id, "label": label }))
}

// ---- trackers -------------------------------------------------------
#[tauri::command]
pub fn log_hydration(state: State<AppState>, glasses: i64) -> R<Value> {
    let total = state.db.lock().log_hydration(glasses).map_err(e)?;
    Ok(json!({ "total_today": total }))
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

// ---- dashboard ------------------------------------------------------
#[tauri::command]
pub fn get_dashboard(state: State<AppState>, range: String) -> R<Value> {
    let db = state.db.lock();
    let conn = db.conn();
    let since = if range == "week" { "-6 days" } else { "0 days" };

    let focus_s: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(duration_s),0) FROM focus_sessions
             WHERE date(started_at) >= date('now',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let taken: i64 = conn
        .query_row(
            "SELECT count(*) FROM break_events
             WHERE status='completed' AND date(queued_at) >= date('now',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let skipped: i64 = conn
        .query_row(
            "SELECT count(*) FROM break_events
             WHERE status='skipped' AND date(queued_at) >= date('now',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let hydration: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(glasses),0) FROM hydration_log
             WHERE date(ts) >= date('now',?1)",
            [since], |r| r.get(0),
        )
        .unwrap_or(0);
    let avg_strain: f64 = conn
        .query_row(
            "SELECT COALESCE(AVG(strain_index),0) FROM strain_samples
             WHERE date(ts) >= date('now',?1)",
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
#[derive(Serialize)]
pub struct SettingsPayload(std::collections::HashMap<String, String>);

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
pub fn update_setting(state: State<AppState>, key: String, value: String) -> R<Value> {
    state.db.lock().set_setting(&key, &value).map_err(e)?;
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
pub fn enable_webcam(state: State<AppState>, consent: bool) -> R<Value> {
    if !consent {
        return Ok(json!({ "ok": false }));
    }
    state.db.lock().set_setting("tier2_webcam", "on").map_err(e)?;
    #[cfg(feature = "vision")]
    crate::vision::start();
    Ok(json!({ "ok": true }))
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

fn bt_str(bt: BreakType) -> &'static str {
    match bt {
        BreakType::Micro => "micro",
        BreakType::Short => "short",
        BreakType::Long => "long",
        BreakType::Meal => "meal",
        BreakType::WindDown => "winddown",
    }
}
