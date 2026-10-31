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
        }
    }

    /// Advance one second of focus time. Returns a due break, if any.
    pub fn tick_focus(&mut self, phase: DayPhase) -> Option<BreakDecision> {
        if self.paused {
            return None;
        }
        self.focus_seconds += 1;
        self.last_micro_s += 1;
        self.last_lumbar_s += 1;
        self.unbroken_work_s += 1;
        self.state = EngineState::Focus;

        // Priority 1 — critical eye strain (time-driven, never gated by webcam).
        if self.last_micro_s >= MICRO_INTERVAL_S {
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
        self.focus_seconds = 0;
        match bt {
            BreakType::Micro => self.last_micro_s = 0,
            BreakType::Short | BreakType::Long => {
                self.last_micro_s = 0;
                self.last_lumbar_s = 0;
            }
            _ => {}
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

    pub fn snooze(&mut self) -> bool {
        if self.snoozes_used >= MAX_SNOOZES {
            return false;
        }
        self.snoozes_used += 1;
        true
    }

    pub fn next_break_in_s(&self) -> i64 {
        let by_block = self.block_target_s - self.focus_seconds;
        let by_micro = MICRO_INTERVAL_S - self.last_micro_s;
        by_block.min(by_micro).max(0)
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
