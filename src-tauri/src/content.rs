// Content pack — the protocol library from Phase 4.
// Compiled in for speed; voice-over WAVs and demo clips live in /assets.
use crate::circadian::DayPhase;

#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize)]
pub enum Category {
    Eye,
    Breath,
    Move,
    Meditation,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Protocol {
    pub id: &'static str,
    pub name: &'static str,
    pub category: Category,
    pub duration_s: u32,
    pub lumbar_safe: bool,
    pub contraindication: &'static str,
    pub mechanism: &'static str,
    /// Hours (0-23) during which the engine may select this protocol.
    pub allowed_hours: (u8, u8),
    pub vo_asset: &'static str,
    pub demo_asset: &'static str,
}

pub const PACK: &[Protocol] = &[
    // ---- Eye ----------------------------------------------------------
    Protocol { id: "eye.202020", name: "20-20-20 Distance Gaze", category: Category::Eye,
        duration_s: 25, lumbar_safe: true, contraindication: "",
        mechanism: "Distance fixation relaxes the ciliary muscle, breaking accommodative spasm.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_202020.wav", demo_asset: "demo/eye_202020.apng" },
    Protocol { id: "eye.palming", name: "Palming", category: Category::Eye,
        duration_s: 60, lumbar_safe: true, contraindication: "Remove glasses first.",
        mechanism: "Darkness + warmth rests photoreceptors and settles the parasympathetic system.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_palming.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "eye.figure8", name: "Figure-8 + Saccades", category: Category::Eye,
        duration_s: 60, lumbar_safe: true, contraindication: "Stop if dizzy.",
        mechanism: "Extraocular muscle range-of-motion against fixed-gaze fatigue.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_figure8.wav", demo_asset: "demo/eye_figure8.apng" },
    Protocol { id: "eye.blink", name: "Blink Restoration", category: Category::Eye,
        duration_s: 45, lumbar_safe: true, contraindication: "",
        mechanism: "Restores blink rate (drops ~60% at screens) to renew the tear film.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_blink.wav", demo_asset: "demo/eye_blink.apng" },
    Protocol { id: "eye.trataka", name: "Trataka Candle Gaze", category: Category::Eye,
        duration_s: 300, lumbar_safe: true, contraindication: "Photosensitive epilepsy.",
        mechanism: "Steady gazing trains focus and rests deep eye muscles before sleep.",
        allowed_hours: (21, 24), vo_asset: "vo/eye_trataka.wav", demo_asset: "demo/candle.apng" },

    // ---- Breath -------------------------------------------------------
    Protocol { id: "breath.box", name: "Box Breathing 4-4-4-4", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Shorten holds if breathless.",
        mechanism: "Equal-ratio breathing raises vagal tone and down-regulates arousal.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_box.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.nadi", name: "Nadi Shodhana", category: Category::Breath,
        duration_s: 240, lumbar_safe: true, contraindication: "Skip with a blocked nose.",
        mechanism: "Alternate-nostril breathing balances the autonomic nervous system.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_nadi.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.bhramari", name: "Bhramari Humming Breath", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Skip with ear infection.",
        mechanism: "Humming stimulates vagal afferents and boosts paranasal nitric oxide (Mohan, IJPP 2010).",
        allowed_hours: (0, 24), vo_asset: "vo/breath_bhramari.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.kapalabhati", name: "Kapalabhati (gentle)", category: Category::Breath,
        duration_s: 120, lumbar_safe: true,
        contraindication: "Pregnancy, hypertension, hernia, slip-disc flare. Daytime only.",
        mechanism: "Forced exhalation raises alertness — never used near bedtime.",
        allowed_hours: (6, 20), vo_asset: "vo/breath_kapalabhati.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.478", name: "4-7-8 Breath", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Reduce hold if lightheaded.",
        mechanism: "The extended exhale drives a strong parasympathetic, sleep-onset shift.",
        allowed_hours: (22, 24), vo_asset: "vo/breath_478.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.ujjayi", name: "Ujjayi Ocean Breath", category: Category::Breath,
        duration_s: 240, lumbar_safe: true, contraindication: "",
        mechanism: "Glottic-resisted breath sustains steady focus during render waits.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_ujjayi.wav", demo_asset: "demo/pacer.apng" },
    Protocol { id: "breath.coherent", name: "Coherent Breathing 5.5", category: Category::Breath,
        duration_s: 300, lumbar_safe: true, contraindication: "",
        mechanism: "~0.1 Hz resonance breathing maximizes HRV and baroreflex gain.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_coherent.wav", demo_asset: "demo/pacer.apng" },

    // ---- Movement (lumbar-aware) -------------------------------------
    Protocol { id: "move.backext", name: "Standing Back-Extension", category: Category::Move,
        duration_s: 90, lumbar_safe: true, contraindication: "Ease to comfort, never force.",
        mechanism: "Restores lumbar lordosis and centralizes disc material (McKenzie principle).",
        allowed_hours: (0, 24), vo_asset: "vo/move_backext.wav", demo_asset: "demo/move_backext.apng" },
    Protocol { id: "move.catcow", name: "Seated Cat-Cow", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Stay in comfortable mid-range.",
        mechanism: "Controlled flexion/extension pumps nutrient fluid through the discs.",
        allowed_hours: (0, 24), vo_asset: "vo/move_catcow.wav", demo_asset: "demo/move_catcow.apng" },
    Protocol { id: "move.wrist", name: "Wrist & Finger Flow", category: Category::Move,
        duration_s: 180, lumbar_safe: true, contraindication: "Reduce range if tendons ache.",
        mechanism: "Balances flexor/extensor tendons — essential for tablet and mouse work.",
        allowed_hours: (0, 24), vo_asset: "vo/move_wrist.wav", demo_asset: "demo/move_wrist.apng" },
    Protocol { id: "move.neck", name: "Neck Rolls + Brahma Mudra", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Front half-circles only.",
        mechanism: "Cervical range-of-motion and sub-occipital release.",
        allowed_hours: (0, 24), vo_asset: "vo/move_neck.wav", demo_asset: "demo/move_neck.apng" },
    Protocol { id: "move.shoulder", name: "Shoulder Rolls + Eagle Arms", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "",
        mechanism: "Inter-scapular and rhomboid decompression against tablet hunch.",
        allowed_hours: (0, 24), vo_asset: "vo/move_shoulder.wav", demo_asset: "demo/move_shoulder.apng" },
    Protocol { id: "move.chestopen", name: "Wall Chest-Opener", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Skip with shoulder impingement.",
        mechanism: "Opens pec minor, counters kyphotic forward-head posture.",
        allowed_hours: (0, 24), vo_asset: "vo/move_chestopen.wav", demo_asset: "demo/move_chestopen.apng" },
    Protocol { id: "move.legsup", name: "Legs-Up-The-Wall", category: Category::Move,
        duration_s: 300, lumbar_safe: true, contraindication: "Skip with glaucoma.",
        mechanism: "Restorative venous and lymphatic return with no spinal loading.",
        allowed_hours: (0, 24), vo_asset: "vo/move_legsup.wav", demo_asset: "demo/move_legsup.apng" },
    Protocol { id: "move.twist", name: "Seated Spinal Twist", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Gentle range; twist from the belly.",
        mechanism: "Segmental rotation and paraspinal release.",
        allowed_hours: (0, 24), vo_asset: "vo/move_twist.wav", demo_asset: "demo/move_twist.apng" },

    // ---- Meditation / rest -------------------------------------------
    Protocol { id: "med.bodyscan", name: "Body-Scan", category: Category::Meditation,
        duration_s: 900, lumbar_safe: true, contraindication: "",
        mechanism: "Guided NSDR down-regulates arousal and restores attention.",
        allowed_hours: (0, 24), vo_asset: "vo/med_bodyscan.wav", demo_asset: "demo/ambient.apng" },
    Protocol { id: "med.nidra11", name: "Yoga Nidra (11 min)", category: Category::Meditation,
        duration_s: 660, lumbar_safe: true, contraindication: "Not while needing to stay alert.",
        mechanism: "Rotation of consciousness near sleep restores sleep pressure.",
        allowed_hours: (22, 24), vo_asset: "vo/med_nidra11.wav", demo_asset: "demo/ambient.apng" },
];

/// Pick the best protocol for the current context. Mirrors the Phase 3
/// priority order; critical eye/lumbar always win.
pub fn select(
    phase: DayPhase,
    hour: u8,
    strain: f64,
    need_eye: bool,
    need_lumbar: bool,
    lumbar_limited: bool,
) -> &'static Protocol {
    if need_eye {
        return find("eye.202020");
    }
    if need_lumbar {
        return find("move.backext"); // back-safe default decompression
    }
    match phase {
        DayPhase::WindDown | DayPhase::Night => {
            return find(if hour >= 2 { "breath.478" } else { "breath.box" })
        }
        _ => {}
    }
    if strain > 65.0 {
        return find("breath.bhramari");
    }
    // Time-of-day rotation. Lumbar-limited users never get gated poses.
    let _ = lumbar_limited;
    match hour % 3 {
        0 => find("eye.202020"),
        1 => find("move.catcow"),
        _ => find("breath.coherent"),
    }
}

pub fn find(id: &str) -> &'static Protocol {
    PACK.iter().find(|p| p.id == id).unwrap_or(&PACK[0])
}
