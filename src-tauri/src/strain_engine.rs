// Strain Index — the fatigue backbone.
// Learns a per-signal 7-day baseline, then scores DEVIATION from it.
// A sustained drop in keystroke/click rate + rising backspace ratio +
// slowing cursor => high strain.
use crate::input_dynamics::RawInputWindow;
use std::collections::VecDeque;

#[derive(Debug, Clone, Default, serde::Serialize)]
pub struct StrainSample {
    pub strain_index: f64,
    pub keystroke_rate: f64,
    pub keystroke_var: f64,
    pub backspace_ratio: f64,
    pub click_rate: f64,
    pub cursor_velocity: f64,
    pub path_overshoot: f64,
    pub active_app: Option<String>,
    pub app_switches: i64,
}

#[derive(Default, Clone)]
struct Baseline {
    keystroke_rate: f64,
    click_rate: f64,
    cursor_velocity: f64,
    backspace_ratio: f64,
    samples: u32,
}

pub struct StrainEngine {
    baseline: Baseline,
    recent: VecDeque<f64>, // last N strain values for smoothing
    dominant: String,
}

impl StrainEngine {
    pub fn new() -> Self {
        StrainEngine {
            baseline: Baseline::default(),
            recent: VecDeque::with_capacity(16),
            dominant: "none".into(),
        }
    }

    pub fn calibrating(&self) -> bool {
        // ~7 days of 1-min windows during work; treat <1500 windows as calibrating.
        self.baseline.samples < 1500
    }

    pub fn recalibrate(&mut self) {
        self.baseline = Baseline::default();
    }

    /// Ingest one minute of input, return a scored sample.
    pub fn ingest(&mut self, raw: &RawInputWindow, active_app: Option<String>, switches: i64)
        -> StrainSample
    {
        self.update_baseline(raw);

        // Each term in [0,1]: 1.0 = maximally fatigued vs baseline.
        let mut terms: Vec<(&str, f64)> = Vec::new();
        if self.baseline.keystroke_rate > 1.0 {
            let drop = 1.0 - (raw.keystroke_rate / self.baseline.keystroke_rate).min(1.0);
            terms.push(("typing slowdown", drop));
        }
        if self.baseline.click_rate > 0.5 {
            let drop = 1.0 - (raw.click_rate / self.baseline.click_rate).min(1.0);
            terms.push(("click decay", drop));
        }
        if self.baseline.cursor_velocity > 1.0 {
            let drop = 1.0 - (raw.cursor_velocity / self.baseline.cursor_velocity).min(1.0);
            terms.push(("motor slowing", drop));
        }
        if self.baseline.backspace_ratio > 0.001 {
            let rise = ((raw.backspace_ratio / self.baseline.backspace_ratio) - 1.0)
                .clamp(0.0, 1.0);
            terms.push(("error correction", rise));
        }
        terms.push(("path overshoot", raw.path_overshoot.clamp(0.0, 1.0)));

        let raw_strain = if terms.is_empty() {
            0.0
        } else {
            terms.iter().map(|(_, v)| v).sum::<f64>() / terms.len() as f64
        };
        self.dominant = terms
            .iter()
            .max_by(|a, b| a.1.partial_cmp(&b.1).unwrap())
            .map(|(n, _)| n.to_string())
            .unwrap_or_else(|| "none".into());

        let strain = (raw_strain * 100.0).clamp(0.0, 100.0);
        self.recent.push_back(strain);
        if self.recent.len() > 12 {
            self.recent.pop_front();
        }
        let smoothed = self.recent.iter().sum::<f64>() / self.recent.len() as f64;

        StrainSample {
            strain_index: smoothed,
            keystroke_rate: raw.keystroke_rate,
            keystroke_var: raw.keystroke_var,
            backspace_ratio: raw.backspace_ratio,
            click_rate: raw.click_rate,
            cursor_velocity: raw.cursor_velocity,
            path_overshoot: raw.path_overshoot,
            active_app,
            app_switches: switches,
        }
    }

    /// The learned baseline as (signal, value) rows for the database.
    pub fn baseline_rows(&self) -> Vec<(&'static str, f64, u32)> {
        let b = &self.baseline;
        vec![
            ("keystroke_rate", b.keystroke_rate, b.samples),
            ("click_rate", b.click_rate, b.samples),
            ("cursor_velocity", b.cursor_velocity, b.samples),
            ("backspace_ratio", b.backspace_ratio, b.samples),
        ]
    }

    pub fn restore_baseline(&mut self, signal: &str, value: f64, samples: u32) {
        let b = &mut self.baseline;
        match signal {
            "keystroke_rate" => b.keystroke_rate = value,
            "click_rate" => b.click_rate = value,
            "cursor_velocity" => b.cursor_velocity = value,
            "backspace_ratio" => b.backspace_ratio = value,
            _ => return,
        }
        b.samples = samples;
    }

    pub fn current(&self) -> f64 {
        self.recent.back().copied().unwrap_or(0.0)
    }

    pub fn dominant_fatigue(&self) -> &str {
        &self.dominant
    }

    fn update_baseline(&mut self, raw: &RawInputWindow) {
        // Exponential moving baseline — only count active windows.
        if raw.keystroke_rate < 1.0 && raw.click_rate < 0.5 {
            return; // idle minute, ignore
        }
        let n = self.baseline.samples as f64;
        let a = if n < 50.0 { 1.0 / (n + 1.0) } else { 0.02 };
        let b = &mut self.baseline;
        b.keystroke_rate += a * (raw.keystroke_rate - b.keystroke_rate);
        b.click_rate += a * (raw.click_rate - b.click_rate);
        b.cursor_velocity += a * (raw.cursor_velocity - b.cursor_velocity);
        b.backspace_ratio += a * (raw.backspace_ratio - b.backspace_ratio);
        b.samples += 1;
    }
}
