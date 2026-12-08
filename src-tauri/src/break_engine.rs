// The Break Engine state machine (Phase 3 spec).
use crate::circadian::DayPhase;
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub enum EngineState {
    Boot,
    Idle,
    Focus,
    MicroBreak,
    ShortBreak,
    LongBreak,
    MealBreak,
    WindDown,
    Away,
    KnownAbsence,
    RenderMode,
    Paused,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub enum BreakType {
    Micro,
    Short,
    Long,
    Meal,
    WindDown,
}

#[derive(Debug, Clone, Serialize)]
pub struct EngineSnapshot {
    pub state: EngineState,
    pub next_break_in_s: i64,
    pub strain_index: f64,
    pub tier: u8,
    pub active_protocol: Option<String>,
    pub day_phase: DayPhase,
    pub calibrating: bool,
}

pub struct BreakEngine {
    pub state: EngineState,
    pub focus_seconds: i64,      // seconds in current focus block
    pub block_target_s: i64,     // current block length (adaptive)
    pub last_micro_s: i64,       // seconds since last 20-20-20
    pub last_lumbar_s: i64,      // seconds since last lumbar decompression
    pub unbroken_work_s: i64,    // seconds since last *real* break (for lockout)
    pub tier: u8,
    pub snoozes_used: u8,
    pub active_break_id: Option<i64>,
    pub active_protocol: Option<String>,
    pub paused: bool,
    pub unlogged_focus_s: i64,   // focus time not yet written to the database
    pub micro_s: i64,            // seconds between the short prompts; 0 = off
}

// 52/17 default cycle.
const FOCUS_BLOCK_S: i64 = 52 * 60;
const MICRO_INTERVAL_S: i64 = 20 * 60;   // 20-20-20
const LUMBAR_INTERVAL_S: i64 = 90 * 60;  // back decompression every 90 min
const LOCKOUT_THRESHOLD_S: i64 = 4 * 3600;
pub const MAX_SNOOZES: u8 = 2;

impl BreakEngine {
    pub fn new() -> Self {
        BreakEngine {
            state: EngineState::Boot,
            focus_seconds: 0,
            block_target_s: FOCUS_BLOCK_S,
            last_micro_s: 0,
            last_lumbar_s: 0,
            unbroken_work_s: 0,
            tier: 0,
            snoozes_used: 0,
            active_break_id: None,
            active_protocol: None,
            paused: false,
            unlogged_focus_s: 0,
            micro_s: MICRO_INTERVAL_S,
        }
    }

    /// Seconds between the short prompts (eye drill or quick movement), from Settings. 0 turns them off.
    pub fn set_micro(&mut self, minutes: i64) {
        self.micro_s = minutes.max(0) * 60;
    }

    /// The interval in force. Test runs can shorten it to see an escalation in seconds.
    fn micro_interval(&self) -> i64 {
        match std::env::var("AURABREAK_TEST_MICRO_S").ok().and_then(|v| v.parse().ok()) {
            Some(t) => t,
            None => self.micro_s,
        }
    }

    /// Advance one second of focus time. Returns a due break, if any.
    pub fn tick_focus(&mut self, phase: DayPhase) -> Option<BreakDecision> {
        if self.paused {
            self.state = EngineState::Paused;
            return None;
        }
        self.unlogged_focus_s += 1;
        self.focus_seconds += 1;
        self.last_micro_s += 1;
        self.last_lumbar_s += 1;
        self.unbroken_work_s += 1;
        self.state = EngineState::Focus;

        // Priority 1 — critical eye strain (time-driven, never gated by webcam).
        let mi = self.micro_interval();
        if mi > 0 && self.last_micro_s >= mi {
            return Some(BreakDecision::critical(BreakType::Micro, "eye"));
        }
        // Priority 2 — critical lumbar decompression.
        if self.last_lumbar_s >= LUMBAR_INTERVAL_S {
            return Some(BreakDecision::critical(BreakType::Short, "lumbar"));
        }
        // Priority 3 — wind-down protocols once past 01:30.
        if phase == DayPhase::WindDown && self.focus_seconds >= self.block_target_s {
            return Some(BreakDecision::normal(BreakType::WindDown));
        }
        // Priority 6 — normal block boundary.
        if self.focus_seconds >= self.block_target_s {
            return Some(BreakDecision::normal(BreakType::Short));
        }
        None
    }

    pub fn lockout_eligible(&self, lockout_enabled: bool) -> bool {
        lockout_enabled && self.unbroken_work_s >= LOCKOUT_THRESHOLD_S
    }

    pub fn begin_break(&mut self, bt: BreakType, protocol_id: String, break_id: i64) {
        self.state = match bt {
            BreakType::Micro => EngineState::MicroBreak,
            BreakType::Short => EngineState::ShortBreak,
            BreakType::Long => EngineState::LongBreak,
            BreakType::Meal => EngineState::MealBreak,
            BreakType::WindDown => EngineState::WindDown,
        };
        self.active_break_id = Some(break_id);
        self.active_protocol = Some(protocol_id);
        self.tier = 0;
    }

    /// Reset focus after a completed break. `real_break` clears the
    /// lockout counter; a 20-sec eye drill does not.
    pub fn end_break(&mut self, bt: BreakType, real_break: bool) {
        // A movement drill, or a real break away from the desk, rests the back.
        // A breathing or eye drill does not, so the 90-minute back break is a safety net.
        let moved = self.active_protocol.as_deref().map_or(false, |p| p.starts_with("move."));
        match bt {
            // A 20-second eye drill does not end the focus block.
            BreakType::Micro => self.last_micro_s = 0,
            _ => {
                self.focus_seconds = 0;
                self.last_micro_s = 0;
            }
        }
        if moved || (real_break && bt != BreakType::Micro) {
            self.last_lumbar_s = 0;
        }
        if real_break {
            self.unbroken_work_s = 0;
        }
        self.snoozes_used = 0;
        self.tier = 0;
        self.active_break_id = None;
        self.active_protocol = None;
        self.state = EngineState::Focus;
    }

    /// Adaptive block sizing (conservative v1 rule).
    pub fn adapt(&mut self, recent_high_energy: bool, strain_spiking: bool) {
        if recent_high_energy && !strain_spiking {
            self.block_target_s = (self.block_target_s + 8 * 60).min(70 * 60);
        } else if strain_spiking {
            self.block_target_s = (self.block_target_s - 12 * 60).max(35 * 60);
        }
    }

    /// Delay the pending break. Refused once the snoozes are used up.
    pub fn snooze(&mut self, secs: i64) -> bool {
        if self.snoozes_used >= MAX_SNOOZES {
            return false;
        }
        self.snoozes_used += 1;
        self.postpone(secs);
        true
    }

    /// Back to Focus, with every due clock set so nothing fires for `secs`.
    pub fn postpone(&mut self, secs: i64) {
        self.focus_seconds = self.focus_seconds.min(self.block_target_s - secs);
        let mi = self.micro_interval();
        if mi > 0 {
            self.last_micro_s = self.last_micro_s.min(mi - secs);
        }
        self.last_lumbar_s = self.last_lumbar_s.min(LUMBAR_INTERVAL_S - secs);
        self.active_break_id = None;
        self.active_protocol = None;
        self.state = EngineState::Focus;
    }

    /// Set the focus block length from the chosen cycle.
    pub fn set_cycle(&mut self, focus_minutes: i64) {
        self.block_target_s = focus_minutes * 60;
    }

    pub fn take_unlogged_focus(&mut self) -> i64 {
        std::mem::take(&mut self.unlogged_focus_s)
    }

    pub fn next_break_in_s(&self) -> i64 {
        let by_block = self.block_target_s - self.focus_seconds;
        let mi = self.micro_interval();
        if mi > 0 {
            by_block.min(mi - self.last_micro_s).max(0)
        } else {
            by_block.max(0)
        }
    }
}

#[derive(Debug, Clone)]
pub struct BreakDecision {
    pub break_type: BreakType,
    /// "eye" | "lumbar" | "" — critical reasons skip Flow Guard deferral.
    pub critical_reason: &'static str,
}

impl BreakDecision {
    fn critical(bt: BreakType, reason: &'static str) -> Self {
        BreakDecision { break_type: bt, critical_reason: reason }
    }
    fn normal(bt: BreakType) -> Self {
        BreakDecision { break_type: bt, critical_reason: "" }
    }
    pub fn is_critical(&self) -> bool {
        !self.critical_reason.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_due_break_fires_once_and_stops_the_clock() {
        let mut e = BreakEngine::new();
        e.state = EngineState::Focus;
        e.last_micro_s = MICRO_INTERVAL_S;
        let d = e.tick_focus(DayPhase::Day).expect("eye break due");
        e.begin_break(d.break_type, "eye.202020".into(), -1);
        assert_eq!(e.state, EngineState::MicroBreak);
    }

    #[test]
    fn an_eye_drill_does_not_end_the_focus_block() {
        let mut e = BreakEngine::new();
        e.focus_seconds = 1200;
        e.last_micro_s = 1200;
        e.end_break(BreakType::Micro, false);
        assert_eq!((e.focus_seconds, e.last_micro_s), (1200, 0));
        e.end_break(BreakType::Short, true);
        assert_eq!(e.focus_seconds, 0);
    }

    #[test]
    fn the_short_prompt_interval_can_be_changed_or_turned_off() {
        let mut e = BreakEngine::new();
        e.state = EngineState::Focus;
        e.set_micro(45);
        e.last_micro_s = 30 * 60;
        assert!(e.tick_focus(DayPhase::Day).is_none(), "30 min is before a 45 min prompt");
        e.last_micro_s = 45 * 60;
        assert!(e.tick_focus(DayPhase::Day).is_some());
        let mut e = BreakEngine::new();
        e.set_micro(0);
        e.last_micro_s = 5 * 3600;
        e.last_lumbar_s = 0;
        assert!(e.tick_focus(DayPhase::Day).is_none(), "off means no short prompts");
        assert!(e.next_break_in_s() > 0);
    }

    #[test]
    fn only_movement_or_a_real_break_restarts_the_back_clock() {
        let mut e = BreakEngine::new();
        e.last_lumbar_s = 4000;
        e.begin_break(BreakType::Short, "breath.box".into(), -1);
        e.end_break(BreakType::Short, false);
        assert_eq!(e.last_lumbar_s, 4000);
        e.begin_break(BreakType::Short, "move.catcow".into(), -1);
        e.end_break(BreakType::Short, false);
        assert_eq!(e.last_lumbar_s, 0);
        e.last_lumbar_s = 4000;
        e.end_break(BreakType::Short, true);
        assert_eq!(e.last_lumbar_s, 0);
    }

    #[test]
    fn snooze_delays_every_clock_and_runs_out() {
        let mut e = BreakEngine::new();
        e.last_micro_s = MICRO_INTERVAL_S;
        e.last_lumbar_s = LUMBAR_INTERVAL_S;
        assert!(e.snooze(300));
        assert_eq!(e.state, EngineState::Focus);
        assert!(e.tick_focus(DayPhase::Day).is_none());
        assert!(e.snooze(300));
        assert!(!e.snooze(300));
    }

    #[test]
    fn pausing_stops_the_clock() {
        let mut e = BreakEngine::new();
        e.paused = true;
        e.last_micro_s = MICRO_INTERVAL_S;
        assert!(e.tick_focus(DayPhase::Day).is_none());
        assert_eq!(e.state, EngineState::Paused);
    }
}
