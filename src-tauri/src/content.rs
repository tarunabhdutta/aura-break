// Content pack — the protocol library from Phase 4.
// Compiled in for speed; voice-over files live in /assets, and the demo
// figures are drawn by the front end (DemoFigure.tsx), keyed on demo_asset.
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
        duration_s: 38, lumbar_safe: true, contraindication: "",
        mechanism: "Distance fixation relaxes the ciliary muscle, breaking accommodative spasm.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_202020.ogg", demo_asset: "eye_202020" },
    Protocol { id: "eye.palming", name: "Palming", category: Category::Eye,
        duration_s: 75, lumbar_safe: true, contraindication: "Remove glasses first.",
        mechanism: "Darkness + warmth rests photoreceptors and settles the parasympathetic system.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_palming.ogg", demo_asset: "eye_palming" },
    Protocol { id: "eye.figure8", name: "Figure-8 + Saccades", category: Category::Eye,
        duration_s: 70, lumbar_safe: true, contraindication: "Stop if dizzy.",
        mechanism: "Extraocular muscle range-of-motion against fixed-gaze fatigue.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_figure8.ogg", demo_asset: "eye_figure8" },
    Protocol { id: "eye.blink", name: "Blink Restoration", category: Category::Eye,
        duration_s: 65, lumbar_safe: true, contraindication: "",
        mechanism: "Restores blink rate (drops ~60% at screens) to renew the tear film.",
        allowed_hours: (0, 24), vo_asset: "vo/eye_blink.ogg", demo_asset: "eye_blink" },
    Protocol { id: "eye.trataka", name: "Trataka Candle Gaze", category: Category::Eye,
        duration_s: 300, lumbar_safe: true, contraindication: "Photosensitive epilepsy.",
        mechanism: "Steady gazing trains focus and rests deep eye muscles before sleep.",
        allowed_hours: (21, 24), vo_asset: "vo/eye_trataka.ogg", demo_asset: "candle" },

    // ---- Breath -------------------------------------------------------
    Protocol { id: "breath.box", name: "Box Breathing 4-4-4-4", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Shorten holds if breathless.",
        mechanism: "Equal-ratio breathing raises vagal tone and down-regulates arousal.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_box.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.nadi", name: "Nadi Shodhana", category: Category::Breath,
        duration_s: 240, lumbar_safe: true, contraindication: "Skip with a blocked nose.",
        mechanism: "Alternate-nostril breathing balances the autonomic nervous system.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_nadi.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.bhramari", name: "Bhramari Humming Breath", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Skip with ear infection.",
        mechanism: "Humming stimulates vagal afferents and boosts paranasal nitric oxide (Mohan, IJPP 2010).",
        allowed_hours: (0, 24), vo_asset: "vo/breath_bhramari.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.kapalabhati", name: "Kapalabhati (gentle)", category: Category::Breath,
        duration_s: 120, lumbar_safe: true,
        contraindication: "Pregnancy, hypertension, hernia, slip-disc flare. Daytime only.",
        mechanism: "Forced exhalation raises alertness — never used near bedtime.",
        allowed_hours: (6, 20), vo_asset: "vo/breath_kapalabhati.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.478", name: "4-7-8 Breath", category: Category::Breath,
        duration_s: 180, lumbar_safe: true, contraindication: "Reduce hold if lightheaded.",
        mechanism: "The extended exhale drives a strong parasympathetic, sleep-onset shift.",
        allowed_hours: (22, 24), vo_asset: "vo/breath_478.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.ujjayi", name: "Ujjayi Ocean Breath", category: Category::Breath,
        duration_s: 240, lumbar_safe: true, contraindication: "",
        mechanism: "Glottic-resisted breath sustains steady focus during render waits.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_ujjayi.ogg", demo_asset: "pacer" },
    Protocol { id: "breath.coherent", name: "Coherent Breathing 5.5", category: Category::Breath,
        duration_s: 300, lumbar_safe: true, contraindication: "",
        mechanism: "~0.1 Hz resonance breathing maximizes HRV and baroreflex gain.",
        allowed_hours: (0, 24), vo_asset: "vo/breath_coherent.ogg", demo_asset: "pacer" },

    // ---- Movement (lumbar-aware) -------------------------------------
    Protocol { id: "move.backext", name: "Standing Back-Extension", category: Category::Move,
        duration_s: 100, lumbar_safe: true, contraindication: "Ease to comfort, never force.",
        mechanism: "Restores lumbar lordosis and centralizes disc material (McKenzie principle).",
        allowed_hours: (0, 24), vo_asset: "vo/move_backext.ogg", demo_asset: "move_backext" },
    Protocol { id: "move.catcow", name: "Seated Cat-Cow", category: Category::Move,
        duration_s: 100, lumbar_safe: true, contraindication: "Stay in comfortable mid-range.",
        mechanism: "Controlled flexion/extension pumps nutrient fluid through the discs.",
        allowed_hours: (0, 24), vo_asset: "vo/move_catcow.ogg", demo_asset: "move_catcow" },
    Protocol { id: "move.wrist", name: "Wrist & Finger Flow", category: Category::Move,
        duration_s: 180, lumbar_safe: true, contraindication: "Reduce range if tendons ache.",
        mechanism: "Balances flexor/extensor tendons — essential for tablet and mouse work.",
        allowed_hours: (0, 24), vo_asset: "vo/move_wrist.ogg", demo_asset: "move_wrist" },
    Protocol { id: "move.neck", name: "Neck Rolls + Brahma Mudra", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Front half-circles only.",
        mechanism: "Cervical range-of-motion and sub-occipital release.",
        allowed_hours: (0, 24), vo_asset: "vo/move_neck.ogg", demo_asset: "move_neck" },
    Protocol { id: "move.shoulder", name: "Shoulder Rolls + Eagle Arms", category: Category::Move,
        duration_s: 100, lumbar_safe: true, contraindication: "",
        mechanism: "Inter-scapular and rhomboid decompression against tablet hunch.",
        allowed_hours: (0, 24), vo_asset: "vo/move_shoulder.ogg", demo_asset: "move_shoulder" },
    Protocol { id: "move.chestopen", name: "Wall Chest-Opener", category: Category::Move,
        duration_s: 95, lumbar_safe: true, contraindication: "Skip with shoulder impingement.",
        mechanism: "Opens pec minor, counters kyphotic forward-head posture.",
        allowed_hours: (0, 24), vo_asset: "vo/move_chestopen.ogg", demo_asset: "move_chestopen" },
    Protocol { id: "move.legsup", name: "Legs-Up-The-Wall", category: Category::Move,
        duration_s: 300, lumbar_safe: true, contraindication: "Skip with glaucoma.",
        mechanism: "Restorative venous and lymphatic return with no spinal loading.",
        allowed_hours: (0, 24), vo_asset: "vo/move_legsup.ogg", demo_asset: "move_legsup" },
    Protocol { id: "move.twist", name: "Seated Spinal Twist", category: Category::Move,
        duration_s: 120, lumbar_safe: true, contraindication: "Gentle range; twist from the belly.",
        mechanism: "Segmental rotation and paraspinal release.",
        allowed_hours: (0, 24), vo_asset: "vo/move_twist.ogg", demo_asset: "move_twist" },

    // ---- Meditation / rest -------------------------------------------
    Protocol { id: "med.bodyscan", name: "Body-Scan", category: Category::Meditation,
        duration_s: 900, lumbar_safe: true, contraindication: "",
        mechanism: "Guided NSDR down-regulates arousal and restores attention.",
        allowed_hours: (0, 24), vo_asset: "vo/med_bodyscan.ogg", demo_asset: "ambient" },
    Protocol { id: "med.nidra11", name: "Yoga Nidra (11 min)", category: Category::Meditation,
        duration_s: 660, lumbar_safe: true, contraindication: "Not while needing to stay alert.",
        mechanism: "Rotation of consciousness near sleep restores sleep pressure.",
        allowed_hours: (22, 24), vo_asset: "vo/med_nidra11.ogg", demo_asset: "ambient" },
];

/// Protocols the rotation never picks by itself: long, floor-based, or special.
const NOT_AUTO: &[&str] = &["move.legsup", "eye.trataka", "breath.kapalabhati"];

/// Is this protocol safe to offer, given what the user asked us to protect?
pub fn allowed_for(p: &Protocol, limitations: &[String]) -> bool {
    limitations.iter().all(|l| match l.as_str() {
        "lumbar" => p.lumbar_safe && p.id != "move.twist",
        "wrist" => p.id != "move.wrist",
        "neck" => p.id != "move.neck",
        "knee" => p.id != "move.legsup",
        _ => true,
    })
}

fn in_hours(p: &Protocol, hour: u8) -> bool {
    let (a, b) = p.allowed_hours;
    hour >= a && hour < b
}

/// The drills worth offering on their own in this category right now.
fn pool(cat: Category, hour: u8, limitations: &[String], max_s: u32) -> Vec<&'static Protocol> {
    PACK.iter()
        .filter(|p| p.category == cat && p.duration_s <= max_s)
        .filter(|p| !NOT_AUTO.contains(&p.id))
        .filter(|p| in_hours(p, hour) && allowed_for(p, limitations))
        .collect()
}

/// The candidate offered longest ago, or never. `recent` lists the ids offered
/// lately, newest first. Ties go to the earlier drill in the pack.
fn least_recent(cands: &[&'static Protocol], recent: &[&str]) -> Option<&'static Protocol> {
    cands.iter().copied().max_by_key(|p| {
        let age = recent.iter().position(|r| *r == p.id).unwrap_or(usize::MAX);
        let slot = PACK.iter().position(|q| q.id == p.id).unwrap_or(0);
        (age, std::cmp::Reverse(slot))
    })
}

fn only(ids: &[&str], hour: u8, limitations: &[String]) -> Vec<&'static Protocol> {
    ids.iter()
        .map(|id| find(id))
        .filter(|p| allowed_for(p, limitations) && (in_hours(p, hour) || p.id == "breath.478" && (hour >= 21 || hour < 7)))
        .collect()
}

/// Pick what to offer. Eye drills, movement and breathing all get their turn:
/// the 20-minute prompt alternates between an eye drill and a quick movement;
/// the main break follows move, breathe, move, breathe; late at night and under
/// strain the choices turn calm. Within each kind, the drill offered longest
/// ago comes next, so nothing in the library sits unused.
/// `recent` is the ids offered lately, newest first; `main_index` counts the
/// main breaks offered so far.
pub fn select(
    phase: DayPhase,
    hour: u8,
    strain: f64,
    need_eye: bool,
    need_lumbar: bool,
    limitations: &[String],
    recent: &[&str],
    main_index: u64,
) -> &'static Protocol {
    if need_eye {
        let eye = pool(Category::Eye, hour, limitations, 80);
        let quick = pool(Category::Move, hour, limitations, 125);
        let last = recent.iter().find_map(|r| {
            let p = PACK.iter().find(|p| p.id == *r)?;
            matches!(p.category, Category::Eye | Category::Move).then_some(p.category)
        });
        let pick = if last == Some(Category::Eye) && !quick.is_empty() { &quick } else { &eye };
        return least_recent(pick, recent)
            .or_else(|| least_recent(&eye, recent))
            .unwrap_or_else(|| find("eye.202020"));
    }
    if need_lumbar {
        let back: Vec<_> = pool(Category::Move, hour, limitations, 125)
            .into_iter()
            .filter(|p| matches!(p.id, "move.backext" | "move.catcow" | "move.twist"))
            .collect();
        return least_recent(&back, recent).unwrap_or_else(|| find("move.backext"));
    }
    let calm = matches!(phase, DayPhase::WindDown | DayPhase::Night);
    if calm || strain > 65.0 {
        let breath = only(&["breath.478", "breath.box", "breath.coherent", "breath.nadi", "breath.bhramari"], hour, limitations);
        let gentle = only(&["move.catcow", "move.neck", "move.shoulder", "move.chestopen"], hour, limitations);
        let eyes = only(&["eye.palming", "eye.blink"], hour, limitations);
        let pattern: [&Vec<&'static Protocol>; 4] = if calm { [&breath, &gentle, &breath, &eyes] } else { [&breath, &breath, &gentle, &breath] };
        let pick = pattern[(main_index % 4) as usize];
        return least_recent(pick, recent)
            .or_else(|| least_recent(&breath, recent))
            .unwrap_or_else(|| find("breath.coherent"));
    }
    let want = [Category::Move, Category::Breath, Category::Move, Category::Breath][(main_index % 4) as usize];
    let pick = pool(want, hour, limitations, u32::MAX);
    least_recent(&pick, recent)
        .or_else(|| least_recent(&pool(Category::Breath, hour, limitations, u32::MAX), recent))
        .unwrap_or_else(|| find("breath.coherent"))
}

/// The background each protocol gets when the user leaves it on Auto.
pub fn auto_ambient(p: &Protocol) -> &'static str {
    match p.id {
        "breath.ujjayi" => "river",
        "breath.478" | "eye.trataka" => "binaural_rest",
        "breath.coherent" => "binaural_recovery",
        "breath.kapalabhati" => "binaural_focus",
        _ => match p.category {
            Category::Eye => "valley_ridge",
            Category::Breath => "valley_lake",
            Category::Move => "valley_terrace",
            Category::Meditation => "tanpura",
        },
    }
}

pub fn find(id: &str) -> &'static Protocol {
    PACK.iter().find(|p| p.id == id).unwrap_or(&PACK[0])
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Run a long day of breaks the way the engine does, feeding each pick back as history.
    fn day(limits: &[String], phase: DayPhase, hour: u8, strain: f64) -> Vec<&'static Protocol> {
        let mut recent: Vec<&str> = Vec::new();
        let mut main = 0u64;
        let mut out = Vec::new();
        for i in 0..42 {
            let micro = i % 3 != 2; // two eye prompts, then a main break
            let p = select(phase, hour, strain, micro, false, limits, &recent, main);
            if !micro {
                main += 1;
            }
            recent.insert(0, p.id);
            out.push(p);
        }
        out
    }

    #[test]
    fn a_day_uses_movement_breathing_and_eyes_not_only_eyes() {
        let d = day(&[], DayPhase::Day, 15, 10.0);
        let count = |c: Category| d.iter().filter(|p| p.category == c).count();
        assert!(count(Category::Eye) < d.len() * 6 / 10, "eyes are {} of {}", count(Category::Eye), d.len());
        assert!(count(Category::Move) >= d.len() / 4, "movement only {}", count(Category::Move));
        assert!(count(Category::Breath) >= d.len() / 8, "breathing only {}", count(Category::Breath));
        let ids: std::collections::HashSet<_> = d.iter().map(|p| p.id).collect();
        assert!(ids.len() >= 12, "only {} different drills in a day", ids.len());
    }

    #[test]
    fn the_same_drill_is_never_offered_twice_running() {
        for p in [DayPhase::Day, DayPhase::Night] {
            let d = day(&[], p, 15, 10.0);
            for w in d.windows(2) {
                assert_ne!(w[0].id, w[1].id);
            }
        }
    }

    #[test]
    fn limits_are_respected_and_the_back_still_gets_care() {
        let limits = vec!["wrist".to_string(), "neck".to_string(), "lumbar".to_string()];
        let d = day(&limits, DayPhase::Day, 15, 10.0);
        assert!(d.iter().all(|p| p.id != "move.wrist" && p.id != "move.neck" && p.id != "move.twist"));
        assert!(d.iter().any(|p| p.id == "move.backext"));
        assert!(d.iter().any(|p| p.id == "move.catcow"));
    }

    #[test]
    fn nights_and_strain_turn_calm_but_still_vary() {
        let night = day(&[], DayPhase::Night, 3, 10.0);
        let ids: std::collections::HashSet<_> = night.iter().map(|p| p.id).collect();
        assert!(ids.len() >= 6, "night day used {} drills", ids.len());
        let strained = day(&[], DayPhase::Day, 15, 90.0);
        assert!(strained.iter().any(|p| p.category == Category::Breath));
    }

    #[test]
    fn critical_back_break_wins_and_alternates() {
        let a = select(DayPhase::Day, 15, 10.0, false, true, &[], &[], 0);
        assert_eq!(a.id, "move.backext");
        let b = select(DayPhase::Day, 15, 10.0, false, true, &[], &[a.id], 0);
        assert_ne!(b.id, a.id);
    }
}
