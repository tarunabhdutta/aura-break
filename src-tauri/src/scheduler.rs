// The 1 Hz heartbeat. Drives the Break Engine, samples the Strain Index
// once a minute, and enforces the editable-but-mandatory routine anchors.
use crate::break_engine::{BreakType, EngineState};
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
    }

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
    let phase = circadian::current_phase(lat, lon, tz, wd_start);

    // --- drive the engine -------------------------------------------
    let decision = {
        let mut engine = state.engine.lock();
        if engine.state == EngineState::Focus || engine.state == EngineState::Boot {
            if engine.state == EngineState::Boot {
                engine.state = EngineState::Focus;
            }
            engine.tick_focus(phase)
        } else {
            None
        }
    };

    if let Some(dec) = decision {
        let hour = Local::now().hour() as u8;
        let strain = state.strain.lock().current();
        let need_eye = dec.critical_reason == "eye";
        let need_lumbar = dec.critical_reason == "lumbar";
        let lumbar_limited = {
            let db = state.db.lock();
            db.conn()
                .query_row(
                    "SELECT count(*) FROM physical_limitations WHERE region='lumbar'",
                    [], |r| r.get::<_, i64>(0),
                )
                .map(|n| n > 0)
                .unwrap_or(false)
        };
        let protocol = content::select(phase, hour, strain, need_eye, need_lumbar, lumbar_limited);

        // Flow Guard: non-critical breaks may be deferred once if a DCC app
        // is fullscreen with recent input. Critical breaks are never deferred.
        crate::notifier::queue_break(app, dec.break_type, protocol, dec.is_critical());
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

    // --- circadian one-shots ----------------------------------------
    if second % 300 == 0 && circadian::warm_screen_due(lat, lon, tz) {
        let _ = app.emit("circadian://phase", phase);
    }
}

fn sample_strain(app: &AppHandle, state: &AppState) {
    let raw = state.input.drain();
    let active_app = crate::window_watcher::active_app();
    let switches = crate::window_watcher::switch_count_and_reset();
    let sample = state.strain.lock().ingest(&raw, active_app, switches);
    if let Err(e) = state.db.lock().insert_strain_sample(&sample) {
        log::warn!("strain sample insert failed: {e}");
    }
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
            let _ = app.emit(
                "anchor://due",
                serde_json::json!({
                    "id": a.id, "kind": a.kind, "label": a.label,
                    "requires_confirm": a.requires_confirm,
                    "min_duration_s": a.min_duration_s,
                }),
            );
        }
        // Mandatory escalation: window is closing and it still isn't logged.
        if mins == a.window_end_min - 15 && a.mandatory {
            let _ = app.emit(
                "anchor://urgent",
                serde_json::json!({
                    "id": a.id, "label": a.label,
                    "message": format!("{} is non-negotiable — its window closes in 15 minutes.", a.label),
                }),
            );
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
                    WHERE label='Yoga class' AND date(queued_at)=date('now')
                    AND status IN ('completed','away')",
        _ => "SELECT count(*) FROM meal_log
                WHERE meal_type=?1 AND date(ts)=date('now')",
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

fn parse_hhmm(s: &str) -> Option<i32> {
    let (h, m) = s.split_once(':')?;
    Some(h.parse::<i32>().ok()? * 60 + m.parse::<i32>().ok()?)
}

/// Helper used by the engine when a manual/away break ends.
pub fn end_active_break(state: &AppState, bt: BreakType, real: bool) {
    state.engine.lock().end_break(bt, real);
}
