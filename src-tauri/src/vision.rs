// Tier 2 webcam CV — blink rate + posture. Compiled only with
// `--features vision`; even then it stays OFF until the user grants
// explicit consent. Frames are processed in memory and NEVER written to
// disk or a socket. There is no network code path here.
#![cfg(feature = "vision")]

use parking_lot::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

static RUNNING: AtomicBool = AtomicBool::new(false);
static LATEST: OnceLock<Mutex<VisionSample>> = OnceLock::new();

#[derive(Debug, Clone, Copy, Default)]
pub struct VisionSample {
    pub blink_rate: f64,    // blinks/min
    pub posture_score: f64, // 0..100, higher = better alignment
}

/// Called only after the consent screen returns true.
pub fn start() {
    if RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    LATEST.get_or_init(|| Mutex::new(VisionSample::default()));
    std::thread::spawn(|| {
        log::info!("vision module started (opt-in, on-device only)");
        // Capture loop: OpenCV/MediaPipe face + pose landmarks.
        // Implementation bound at Phase 5b; placeholder keeps the
        // feature-flagged build green.
        while RUNNING.load(Ordering::SeqCst) {
            std::thread::sleep(std::time::Duration::from_millis(200));
        }
    });
}

pub fn stop() {
    RUNNING.store(false, Ordering::SeqCst);
}

pub fn latest() -> Option<VisionSample> {
    LATEST.get().map(|m| *m.lock())
}
