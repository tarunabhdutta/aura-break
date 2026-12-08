// Water reminders. A small card asks for a glass of water at a steady rhythm while you work.
//
// The clock counts only focus time at the desk: it stands still while you are away, paused, or in a break,
// so coming back from lunch never meets an instant reminder. A glass logged anywhere (the card, the
// dashboard, the break log) restarts it. Nothing is asked once the day's goal is reached, or outside
// the work hours set in Settings.
use crate::break_engine::EngineState;
use crate::{audio_player, window_watcher, AppState};
use chrono::{Local, Timelike};
use std::sync::atomic::{AtomicI64, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

/// Seconds of focus time since the last glass, reminder or answer. The countdown to the next card.
static FOCUS_S: AtomicI64 = AtomicI64::new(0);

pub const DEFAULT_EVERY_MIN: i64 = 60;
pub const DEFAULT_GOAL: i64 = 8;
const LATER_S: i64 = 15 * 60;
const FLOW_GRACE_S: i64 = 10 * 60;

/// What the decision needs to know. All plain numbers, so it can be tested without a window.
pub struct Inputs {
    pub minute_of_day: i32,
    pub work_start: i32,
    pub work_end: i32,
    pub focus_s: i64,
    pub every_s: i64,
    pub glasses: i64,
    pub goal: i64,
    pub at_desk: bool,
    pub in_flow: bool,
}

/// Is the moment inside the work hours? The window may cross midnight (11:00 to 03:00).
pub fn in_hours(minute: i32, start: i32, end: i32) -> bool {
    if start == end {
        return true;
    }
    if start < end {
        minute >= start && minute < end
    } else {
        minute >= start || minute < end
    }
}

/// Should the card appear now?
pub fn is_due(i: &Inputs) -> bool {
    if i.every_s <= 0 || !i.at_desk || i.glasses >= i.goal {
        return false;
    }
    if !in_hours(i.minute_of_day, i.work_start, i.work_end) {
        return false;
    }
    if i.focus_s < i.every_s {
        return false;
    }
    // Do not cut across a full-screen creative app (a render, a grade); wait, but never more than ten minutes.
    if i.in_flow && i.focus_s < i.every_s + FLOW_GRACE_S {
        return false;
    }
    true
}

/// Focus seconds to set the clock to after "Later": the card returns in about 15 minutes.
pub fn later_clock(every_s: i64) -> i64 {
    let wait = LATER_S.min(every_s / 2).max(60);
    (every_s - wait).max(0)
}

/// A glass was drunk: the whole interval starts again.
pub fn reset() {
    FOCUS_S.store(0, Ordering::Relaxed);
}

/// "Later": come back in about 15 minutes of work.
pub fn later(app: &AppHandle) {
    let every = settings_every_s(app);
    FOCUS_S.store(later_clock(every), Ordering::Relaxed);
}

fn parse_hhmm(s: &str) -> Option<i32> {
    let (h, m) = s.split_once(':')?;
    Some(h.parse::<i32>().ok()? * 60 + m.parse::<i32>().ok()?)
}

fn every_from(setting: Option<String>) -> i64 {
    // Test runs can shorten it to see a card in seconds.
    if let Some(t) = std::env::var("AURABREAK_TEST_WATER_S").ok().and_then(|v| v.parse::<i64>().ok()) {
        return t;
    }
    let min = setting.and_then(|v| v.parse::<i64>().ok()).unwrap_or(DEFAULT_EVERY_MIN);
    min.clamp(15, 240) * 60
}

fn settings_every_s(app: &AppHandle) -> i64 {
    let state = app.state::<AppState>();
    let v = state.db.lock().get_setting("water_every_min");
    every_from(v)
}

/// Where the countdown stands, for the dashboard.
pub struct Status {
    pub on: bool,
    pub glasses: i64,
    pub goal: i64,
    pub next_in_min: Option<i64>,
}

pub fn status(state: &AppState) -> Status {
    let db = state.db.lock();
    let on = db.get_setting("water_on").as_deref() != Some("off");
    let goal = db.get_setting("water_goal").and_then(|v| v.parse().ok()).unwrap_or(DEFAULT_GOAL).clamp(1, 20);
    let every = every_from(db.get_setting("water_every_min"));
    let glasses = glasses_today(&db);
    let left = (every - FOCUS_S.load(Ordering::Relaxed)).max(0);
    Status { on, glasses, goal, next_in_min: if on && glasses < goal { Some((left + 59) / 60) } else { None } }
}

fn glasses_today(db: &crate::db::Db) -> i64 {
    db.conn()
        .query_row(
            "SELECT COALESCE(SUM(glasses),0) FROM hydration_log WHERE date(ts,'localtime')=date('now','localtime')",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
}

/// Called once a second by the heartbeat.
pub fn tick(app: &AppHandle, second: u64) {
    let state = app.state::<AppState>();
    let at_desk = {
        let e = state.engine.lock();
        e.state == EngineState::Focus && !e.paused
    };
    if at_desk {
        FOCUS_S.fetch_add(1, Ordering::Relaxed);
    }
    // The decision itself is cheap but reads settings; twice a minute is plenty.
    if second % 30 != 7 {
        return;
    }
    let (on, work_start, work_end, every_s, glasses, goal) = {
        let db = state.db.lock();
        (
            db.get_setting("water_on").as_deref() != Some("off"),
            parse_hhmm(&db.get_setting("work_start").unwrap_or_default()).unwrap_or(11 * 60),
            parse_hhmm(&db.get_setting("work_end").unwrap_or_default()).unwrap_or(3 * 60),
            every_from(db.get_setting("water_every_min")),
            glasses_today(&db),
            db.get_setting("water_goal").and_then(|v| v.parse().ok()).unwrap_or(DEFAULT_GOAL).clamp(1, 20),
        )
    };
    if !on {
        return;
    }
    let now = Local::now();
    let due = is_due(&Inputs {
        minute_of_day: (now.hour() * 60 + now.minute()) as i32,
        work_start,
        work_end,
        focus_s: FOCUS_S.load(Ordering::Relaxed),
        every_s,
        glasses,
        goal,
        at_desk,
        in_flow: window_watcher::in_creative_flow(),
    });
    if due {
        // The next card is a full interval away unless the answer says otherwise.
        reset();
        show_card(app, glasses, goal);
    }
}

fn test_windowed() -> bool {
    std::env::var_os("AURABREAK_TEST_WINDOWED").is_some()
}

/// The small card, a chime and the sound of a drop. It closes itself after two minutes if nobody answers.
pub fn show_card(app: &AppHandle, glasses: i64, goal: i64) {
    audio_player::play_cue(app, "chime_soft");
    let a = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(700));
        audio_player::play_sfx(&a, "water_drop");
        // then the guide asks aloud: "Time for a glass of water. Take a few slow sips." (off with Spoken guidance)
        std::thread::sleep(Duration::from_millis(1300));
        audio_player::play_voice(&a, "say_water");
    });
    crate::notifier::close_window(app, "water");
    let url = format!("index.html#/hud?water=1&n={glasses}&goal={goal}");
    let _ = WebviewWindowBuilder::new(app, "water", WebviewUrl::App(url.into()))
        .title("AURA BREAK")
        .inner_size(360.0, 150.0)
        .position(40.0, 400.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(!test_windowed())
        .skip_taskbar(true)
        .build();
    let a = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(120));
        crate::notifier::close_window(&a, "water");
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> Inputs {
        Inputs {
            minute_of_day: 14 * 60,
            work_start: 11 * 60,
            work_end: 3 * 60,
            focus_s: 3600,
            every_s: 3600,
            glasses: 2,
            goal: 8,
            at_desk: true,
            in_flow: false,
        }
    }

    #[test]
    fn a_card_is_due_after_a_full_interval_at_the_desk() {
        assert!(is_due(&base()));
        let mut i = base();
        i.focus_s = 3599;
        assert!(!is_due(&i), "one second early");
    }

    #[test]
    fn nothing_is_asked_away_from_the_desk_or_after_the_goal() {
        let mut i = base();
        i.at_desk = false;
        assert!(!is_due(&i));
        let mut i = base();
        i.glasses = 8;
        assert!(!is_due(&i), "goal reached");
        let mut i = base();
        i.every_s = 0;
        assert!(!is_due(&i));
    }

    #[test]
    fn the_work_window_may_cross_midnight() {
        assert!(in_hours(23 * 60, 11 * 60, 3 * 60));
        assert!(in_hours(60, 11 * 60, 3 * 60), "01:00 is inside 11:00-03:00");
        assert!(!in_hours(7 * 60, 11 * 60, 3 * 60));
        assert!(in_hours(10 * 60, 9 * 60, 21 * 60));
        assert!(!in_hours(22 * 60, 9 * 60, 21 * 60));
        let mut i = base();
        i.minute_of_day = 7 * 60;
        assert!(!is_due(&i), "07:00 is outside the work hours");
    }

    #[test]
    fn a_full_screen_creative_app_delays_the_card_by_ten_minutes_at_most() {
        let mut i = base();
        i.in_flow = true;
        assert!(!is_due(&i));
        i.focus_s = 3600 + 599;
        assert!(!is_due(&i));
        i.focus_s = 3600 + 600;
        assert!(is_due(&i), "after ten minutes it is shown anyway");
    }

    #[test]
    fn later_returns_in_about_fifteen_minutes() {
        assert_eq!(later_clock(3600), 3600 - 900);
        assert_eq!(later_clock(1800), 1800 - 900);
        assert_eq!(later_clock(900), 900 - 450, "a short interval waits half of itself");
        assert!(later_clock(60) <= 60);
    }

    #[test]
    fn the_interval_is_kept_in_a_sane_range() {
        assert_eq!(every_from(Some("5".into())), 15 * 60);
        assert_eq!(every_from(Some("500".into())), 240 * 60);
        assert_eq!(every_from(Some("45".into())), 45 * 60);
        assert_eq!(every_from(None), 3600);
    }
}
