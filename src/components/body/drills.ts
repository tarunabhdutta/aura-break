import { add, norm, patch, type HandSpec, type PosePatch, type PoseSpec, type V } from "./engine";
import { arc, line, type Drill, type Key, type Prop } from "./player";

// Every pose here follows docs/DRILL_FORM_RESEARCH.md (desk-safe ranges, sourced), and every
// step starts where the matching sentence starts in the session's voice file.

const mx = (v: V): V => [-v[0], v[1], v[2]];
const mirrorHand = (h: HandSpec): HandSpec => ({ ...h, p: mx(h.p), pole: mx(h.pole), dir: mx(h.dir), palm: mx(h.palm) });
// Build both hands from the right hand's spec.
const hands = (r: HandSpec) => ({ hr: r, hl: mirrorHand(r) });
// Swap the figure left for right (a mirrored pose).
function mirror(p: PoseSpec): PoseSpec {
  const e = (v: V): V => [-v[0], v[1], -v[2]];
  return {
    ...p, root: mx(p.root), rot: e(p.rot), lumbar: e(p.lumbar), chest: e(p.chest), neck: e(p.neck), head: e(p.head),
    shrugL: p.shrugR, shrugR: p.shrugL, proL: p.proR, proR: p.proL,
    hl: mirrorHand(p.hr), hr: mirrorHand(p.hl),
    fl: { p: mx(p.fr.p), pole: mx(p.fr.pole), dir: mx(p.fr.dir) }, fr: { p: mx(p.fl.p), pole: mx(p.fl.pole), dir: mx(p.fl.dir) },
  };
}

const Z: V = [0, 0, 0];
// Shoulder joint in the chest frame, for placing elbows exactly.
const SHOULDER_R: V = [-0.175, 0.255, -0.01];

// Relaxed arms hanging at the sides (chest frame, so they follow the trunk).
const HANG: HandSpec = { p: [-0.2, -0.255, 0.04], s: "chest", pole: [-0.2, 0, -1], dir: [0, -1, 0.12], palm: [1, 0, 0], curl: 0.3, spread: 0 };

const STAND: PoseSpec = {
  root: [0, 0.97, 0], rot: Z, lumbar: Z, chest: Z, neck: Z, head: Z,
  shrugL: 0, shrugR: 0, proL: 0, proR: 0,
  ...hands(HANG),
  fr: { p: [-0.1, 0.075, 0], pole: [0, 0, 1], dir: [-0.12, 0, 1] },
  fl: { p: [0.1, 0.075, 0], pole: [0, 0, 1], dir: [0.12, 0, 1] },
};

// Sitting tall at the front of a chair, feet flat and hip-width, hands resting on the thighs
// just above the knees.
const ON_KNEES: HandSpec = { p: [-0.125, 0.645, 0.27], s: "world", pole: [-0.7, -0.2, -1], dir: [0, -0.3, 1], palm: [0, -0.95, -0.3], curl: 0.3, spread: 0.1 };
const SIT: PoseSpec = {
  ...STAND,
  root: [0, 0.6, 0.04],
  rot: [0, 7, 0],
  lumbar: [0, -3, 0],
  chest: [0, -1, 0],
  ...hands(ON_KNEES),
  fr: { p: [-0.13, 0.08, 0.46], pole: [0, 0.4, 1], dir: [-0.08, 0, 1] },
  fl: { p: [0.13, 0.08, 0.46], pole: [0, 0.4, 1], dir: [0.08, 0, 1] },
};

const WOOD = "#7a5234";
const CHAIR: Prop[] = [
  { lo: [-0.24, 0.42, -0.24], hi: [0.24, 0.46, 0.2], color: WOOD },
  { lo: [-0.23, 0, 0.15], hi: [-0.19, 0.42, 0.19], color: WOOD },
  { lo: [0.19, 0, 0.15], hi: [0.23, 0.42, 0.19], color: WOOD },
  { lo: [-0.23, 0, -0.24], hi: [-0.19, 0.95, -0.2], color: WOOD },
  { lo: [0.19, 0, -0.24], hi: [0.23, 0.95, -0.2], color: WOOD },
  { lo: [-0.2, 0.62, -0.235], hi: [0.2, 0.92, -0.215], color: "#8a603e" },
];

// An elbow placed exactly (chest frame), with the forearm pointing a given way.
function arm(elbow: V, fore: V, palm: V, curl = 0.15, spread = 0.2): HandSpec {
  const f = norm(fore);
  return { p: add(elbow, [f[0] * 0.265, f[1] * 0.265, f[2] * 0.265]), s: "chest", pole: [elbow[0] - SHOULDER_R[0], elbow[1] - SHOULDER_R[1], elbow[2] - SHOULDER_R[2]], dir: fore, palm, curl, spread };
}

const k = (t: number, p: PoseSpec, cue?: string): Key => ({ t, p, cue });

// ---- 1. Standing back extension ---------------------------------------------------------------

const BX_HANDS: PosePatch = hands({ p: [-0.1, 0.06, -0.152], s: "pelvis", pole: [-0.55, -0.1, -1], dir: [0, -1, 0], palm: [0, 0, 1], curl: 0.1, spread: 0.15 });
const BX_UP = patch(STAND, BX_HANDS);
const BX_ARCH = patch(BX_UP, { root: [0, 0.965, 0.05], rot: [0, -3, 0], lumbar: [0, -12, 0], chest: [0, -5, 0], neck: [0, 4, 0], head: [0, -2, 0] });

const backext: Drill = {
  cam: { yaw: 64, pitch: 6, dist: 2.9, target: [0, 0.93, 0], lens: 1.38 },
  stage: [0, 0, 0],
  props: [],
  thumb: 20,
  steps: [
    { at: 0, title: "Set up", text: "Stand tall, feet hip-width apart. Place your palms on your lower back, just above the hips, fingers pointing down and elbows back.",
      keys: [k(0, STAND), k(2.4, STAND), k(5.4, BX_UP, "Hands on the lower back")], focus: ["lowback"] },
    { at: 11.2, title: "Lean back", text: "Ease your hips forward and lean back from the lower back, only as far as is comfortable. Knees straight, chin level, gaze to where the wall meets the ceiling. Hold three slow breaths.",
      keys: [k(3, BX_ARCH, "Hips forward, lean back"), k(5, BX_ARCH, "Hold · 3 slow breaths")], focus: ["lowback"],
      arrows: [
        { pts: (s) => arc(s.pelvis.o, [0, 1, 0], [0, 0, -1], 0.78, -4, 20), to: 6 },
        { pts: (s) => line(add(s.pelvis.o, [0, -0.02, 0.15]), add(s.pelvis.o, [0, -0.02, 0.28])), to: 6 },
      ] },
    { at: 35.6, title: "Rise, then two more", text: "Rise back to upright, led by the chest. Then two more: hips forward, lean back, hold, and rise.",
      keys: [k(2, BX_UP, "Rise"), k(3.5, BX_UP), k(6, BX_ARCH, "Lean back"), k(12, BX_ARCH, "Hold")], loop: 14, reps: 2, focus: ["lowback"] },
    { at: 64.2, title: "Stand tall", text: "Stand tall. You've been folded forward at the desk; this is the opposite shape, and your spine needs it.",
      keys: [k(2.2, BX_UP), k(5, STAND)] },
  ],
};

// ---- 2. Seated cat-cow ------------------------------------------------------------------------

const CC_COW = patch(SIT, { root: [0, 0.6, 0.05], rot: [0, 22, 0], lumbar: [0, -17, 0], chest: [0, -15, 0], neck: [0, -9, 0], head: [0, -11, 0], proL: -0.035, proR: -0.035 });
const CC_CAT = patch(SIT, { rot: [0, -12, 0], lumbar: [0, 17, 0], chest: [0, 19, 0], neck: [0, 9, 0], head: [0, 15, 0], proL: 0.03, proR: 0.03 });

const catcow: Drill = {
  cam: { yaw: 80, pitch: 8, dist: 2.35, target: [0, 0.8, 0.12], lens: 1.38 },
  stage: [0, 0, 0.1],
  props: CHAIR,
  thumb: 9,
  steps: [
    { at: 0, title: "Sit tall", text: "Sit tall at the front of the chair, feet flat and hip-width apart, hands resting on your knees.",
      keys: [k(0, SIT), k(3, SIT, "Sit tall")] },
    { at: 3, title: "Inhale · Cow", text: "Breathe in. Tilt the pelvis forward and let the belly drop, roll the shoulders back, and lift the chest and your gaze a little. This is Cow.",
      keys: [k(5, CC_COW, "Inhale · Cow")], focus: ["spine"],
      arrows: [{ pts: (s) => arc(s.pelvis.o, [0, 1, 0], [0, 0, 1], 0.72, 6, -12), from: 0, to: 6 }] },
    { at: 15.6, title: "Exhale · Cat", text: "Breathe out. Tilt the pelvis back and round the whole spine, tuck the chin and draw the navel in. This is Cat.",
      keys: [k(4.5, CC_CAT, "Exhale · Cat")], focus: ["spine"],
      arrows: [{ pts: (s) => arc(s.pelvis.o, [0, 1, 0], [0, 0, -1], 0.62, -6, 14), from: 0, to: 6 }] },
    { at: 27.2, title: "Flow with the breath", text: "Keep flowing slowly with the breath, in the comfortable middle of the range: inhale to Cow, exhale to Cat.",
      keys: [k(5, CC_COW, "Inhale · Cow"), k(10, CC_CAT, "Exhale · Cat")], loop: 10, reps: 6, focus: ["spine"] },
    { at: 92.8, title: "Centre", text: "Come back to centre and sit tall.",
      keys: [k(2.6, SIT, "Sit tall")] },
  ],
};

// ---- 3. Wrist and finger flow -------------------------------------------------------------

const W_OUT: HandSpec = { p: [-0.13, 0.2, 0.4], s: "chest", pole: [-0.4, -1, 0], dir: [0, 0, 1], palm: [0, -1, 0], curl: 0, spread: 1 };
const W_OPEN = patch(SIT, hands(W_OUT));
const W_FIST = patch(SIT, hands({ ...W_OUT, curl: 1, spread: 0 }));
const W_LOOSE = patch(SIT, hands({ ...W_OUT, curl: 0.45, spread: 0.1 }));
function wristTilt(a: number, dirSign: number): PoseSpec {
  const r = (a * Math.PI) / 180;
  return patch(SIT, hands({ ...W_OUT, curl: 0.45, spread: 0.1, dir: [Math.sin(r) * 0.32 * dirSign, Math.cos(r) * 0.62, 1] }));
}
// Five slow circles one way, then five the other, 8 keys per circle.
function circles(start: number, period: number): Key[] {
  const out: Key[] = [];
  for (let n = 0; n < 10; n++) {
    const sign = n < 5 ? 1 : -1;
    for (let j = 0; j < 8; j++) {
      out.push(k(start + (n * 8 + j) * (period / 8), wristTilt(j * 45, sign), `Circle ${(n % 5) + 1} of 5 · ${n < 5 ? "one way" : "the other way"}`));
    }
  }
  return out;
}
const PRAYER: HandSpec = { p: [-0.019, 0.12, 0.2], s: "chest", pole: [-1, -0.35, 0.1], dir: [0, 1, 0.06], palm: [1, 0, 0], curl: 0, spread: 0 };
const W_PRAYER = patch(SIT, hands(PRAYER));
const W_PRAYER_LOW = patch(SIT, hands({ ...PRAYER, p: [-0.019, -0.03, 0.22], pole: [-1, 0.05, 0.1], dir: [0, 1, 0.04] }));
const W_APART = patch(SIT, hands({ ...PRAYER, p: [-0.09, 0.06, 0.26], dir: [0, 0.2, 1], palm: [0.5, 0, 0], curl: 0.3 }));
const REV: HandSpec = { p: [-0.02, 0.1, 0.22], s: "chest", pole: [-1, -0.2, 0], dir: [0, -1, 0.06], palm: [-1, 0, 0], curl: 0, spread: 0 };
const W_REV = patch(SIT, hands(REV));
const W_REV_LIFT = patch(SIT, hands({ ...REV, p: [-0.02, 0.2, 0.21], pole: [-1, 0.75, -0.1] }));

const wrist: Drill = {
  cam: { yaw: 22, pitch: 14, dist: 1.25, target: [0, 1.0, 0.24], lens: 1.32 },
  stage: [0, 0, 0.1],
  props: CHAIR,
  thumb: 52,
  steps: [
    { at: 0, title: "Spread and close", text: "Hold both hands out in front at chest height, palms down. Spread the fingers wide, then close them into soft fists.",
      keys: [k(1.6, W_OPEN, "Spread wide"), k(3.2, W_FIST, "Soft fist")], loop: 3.2, focus: ["forearms"] },
    { at: 20.2, title: "Wrist circles", text: "Make soft fists and circle the wrists slowly: five circles one way, then five the other way. The forearms stay still.",
      keys: [k(1.2, W_LOOSE), ...circles(1.6, 2.15)], focus: ["forearms"] },
    { at: 43.8, title: "Palms together", text: "Press the palms together in front of your chest, fingers pointing up, elbows out to the sides.",
      keys: [k(3, W_PRAYER, "Palms together")], cam: { yaw: 52, pitch: 10, dist: 1.3, target: [0, 0.98, 0.2], lens: 1.32 } },
    { at: 47.6, title: "Lower and hold", text: "Keep the palms pressed together and slowly lower the hands toward your waist, until you feel a stretch under the forearms. Hold, breathing slowly.",
      keys: [k(4, W_PRAYER_LOW, "Lower the hands"), k(6, W_PRAYER_LOW, "Hold · feel the stretch")], focus: ["forearms"],
      arrows: [{ pts: (s) => line(add(s.wr[1], [-0.08, 0.04, 0.05]), add(s.wr[1], [-0.08, -0.12, 0.05])), to: 4.5 }] },
    { at: 77.2, title: "Reverse prayer", text: "Turn the hands over: backs of the hands together in front of the chest, fingers pointing down.",
      keys: [k(1.6, W_APART), k(3.6, W_REV, "Backs of the hands together")] },
    { at: 81.4, title: "Lift and hold", text: "Gently lift the elbows out to the sides to stretch the tops of the forearms. Keep the shoulders down. Hold, breathing slowly.",
      keys: [k(3.5, W_REV_LIFT, "Lift the elbows"), k(5.5, W_REV_LIFT, "Hold · feel the stretch")], focus: ["forearms"],
      arrows: [{ pts: (s) => line(add(s.el[1], [-0.06, -0.08, 0]), add(s.el[1], [-0.06, 0.06, 0])), to: 4 }] },
    { at: 107.4, title: "Shake out", text: "Release, and shake the hands out gently. Your hands draw and animate all day; give them this.",
      keys: [k(1.5, W_LOOSE), k(1.9, wristTilt(0, 1)), k(2.3, wristTilt(180, 1))], loop: 0.8 },
  ],
};

// ---- 4. Neck half-circles and Brahma Mudra --------------------------------------------------

const neckPose = (yaw: number, pitch: number, roll: number) => patch(SIT, { neck: [yaw / 2, pitch / 2, roll / 2], head: [yaw / 2, pitch / 2, roll / 2] });
const N0 = neckPose(0, 0, 0);
const N_RT = neckPose(0, 6, 30), N_DR = neckPose(0, 24, 20), N_D = neckPose(0, 34, 0), N_DL = neckPose(0, 24, -20), N_LT = neckPose(0, 6, -30);
const N_UP = neckPose(0, -20, 0), N_DOWN = neckPose(0, 32, 0), N_L = neckPose(52, 0, 0), N_R = neckPose(-52, 0, 0);
const halfCircles = (lead: number): Key[] => [
  k(lead, N_RT, "Right ear down"), k(lead + 1.4, N_DR, "Chin down, to the left"), k(lead + 2.8, N_D), k(lead + 4.2, N_DL), k(lead + 5.6, N_LT, "Left ear down"),
  k(lead + 7, N_DL, "Chin down, to the right"), k(lead + 8.4, N_D), k(lead + 9.8, N_DR),
];
const brahma: Key[] = [
  k(0.5, N0), k(2.8, N_UP, "Look gently up"), k(4.8, N_UP), k(7, N0, "Centre"), k(8.2, N0),
  k(10.4, N_DOWN, "Look down"), k(12.4, N_DOWN), k(14.6, N0, "Centre"), k(15.8, N0),
  k(18, N_L, "Look left"), k(20, N_L), k(22.2, N0, "Centre"), k(23.4, N0),
  k(25.6, N_R, "Look right"), k(27.6, N_R), k(29.8, N0, "Centre"),
];

const neck: Drill = {
  cam: { yaw: 14, pitch: 5, dist: 1.3, target: [0, 1.16, 0], lens: 1.35 },
  stage: [0, 0, 0.1],
  props: CHAIR,
  thumb: 5,
  steps: [
    { at: 0, title: "Right ear down", text: "Sit tall with the shoulders relaxed. Slowly let your right ear drop toward your right shoulder. Keep the shoulder down; don't lift it to meet the ear.",
      keys: [k(1.5, N0), k(5, N_RT, "Right ear down")], focus: ["neck"],
      arrows: [{ pts: (s) => arc(s.neckTop, [0, 1, 0], [-1, 0, 0], 0.24, 0, 30), from: 1.5, to: 6 }] },
    { at: 13.6, title: "Half-circles, front only", text: "Roll the chin slowly down across the chest to the left side, then back to the right. Half-circles in front only. Never roll the head backward.",
      keys: halfCircles(1.4), loop: 11.2, reps: 4, focus: ["neck"],
      arrows: [{ pts: (s) => arc(add(s.neckTop, [0, 0.05, 0.08]), [-1, 0, 0], [0, -1, 0], 0.17, 0, 180), to: 9 }] },
    { at: 62.8, title: "Brahma Mudra", text: "Turn the head slowly to the four directions, pausing in the centre each time: look gently up, then down, then left, then right. Up is small; never tip the head far back.",
      keys: brahma, loop: 31, focus: ["neck"] },
    { at: 100.8, title: "Rest", text: "Good. Rest your head balanced over your shoulders.",
      keys: [k(2.2, N0, "Head over the shoulders")] },
  ],
};

// ---- 5. Shoulder rolls and eagle arms ------------------------------------------------------------

const S_HANG: HandSpec = { ...HANG, p: [-0.24, -0.29, 0.06] };
const S_BASE = patch(SIT, hands(S_HANG));
const roll = (shrug: number, pro: number) => patch(S_BASE, { shrugL: shrug, shrugR: shrug, proL: pro, proR: pro });
const ROLL_UP = roll(0.045, 0.005), ROLL_BACK = roll(0.022, -0.04), ROLL_DOWN = roll(-0.012, -0.008), ROLL_FWD = roll(0.018, 0.03);
const rolls: Key[] = [k(1, ROLL_UP, "Up to the ears"), k(2.2, ROLL_BACK, "Back"), k(3.4, ROLL_DOWN, "Down"), k(4.4, ROLL_FWD, "Round")];

const E_FWD = patch(SIT, { hr: arm([-0.17, 0.2, 0.28], [0, 0.05, 1], [1, 0, 0], 0.1, 0.1), hl: mirrorHand(arm([-0.17, 0.2, 0.28], [0, 0.05, 1], [1, 0, 0], 0.1, 0.1)) });
// The left arm placed by its own elbow (chest frame), built as the mirror of a right arm.
const armL = (elbow: V, fore: V, palm: V, curl = 0.15, spread = 0.2) => mirrorHand(arm(mx(elbow), mx(fore), mx(palm), curl, spread));
// Right arm over the left: the right elbow rests on top of the left in front of the chest,
// forearms up, palms together in front of the face.
function eagle(lift: boolean): PoseSpec {
  const y = lift ? 0.05 : 0;
  return patch(SIT, {
    hr: arm([-0.004, 0.205 + y, 0.26 + y * 0.3], [-0.06, 1, 0.03], [1, 0, 0], 0, 0),
    hl: armL([0.006, 0.15 + y, 0.25 + y * 0.3], [0.07, 1, 0.1], [-1, 0, 0], 0, 0),
    proL: lift ? 0.025 : 0.012, proR: lift ? 0.025 : 0.012,
  });
}
function eagleCross(): PoseSpec {
  return patch(SIT, {
    hr: arm([0.0, 0.22, 0.27], [0.5, 0.12, 0.85], [0, -1, 0], 0.1, 0.1),
    hl: armL([0.01, 0.165, 0.26], [-0.5, 0.12, 0.85], [0, -1, 0], 0.1, 0.1),
  });
}
const EAGLE = eagle(false), EAGLE_LIFT = eagle(true), CROSS = eagleCross();
const EAGLE2 = mirror(EAGLE), EAGLE2_LIFT = mirror(EAGLE_LIFT), CROSS2 = mirror(CROSS);

const shoulder: Drill = {
  cam: { yaw: 58, pitch: 6, dist: 1.6, target: [0, 1.05, 0.02], lens: 1.36 },
  stage: [0, 0, 0.1],
  props: CHAIR,
  thumb: 45,
  steps: [
    { at: 0, title: "Shoulder rolls", text: "Let the arms hang. Roll both shoulders slowly up toward your ears, back, down, and round again. Big, slow circles.",
      keys: [k(0.6, S_BASE), ...rolls], loop: 4.4, reps: 6, focus: ["shoulders"],
      arrows: [{ pts: (s) => arc(add(s.sh[0], [0.09, 0, 0]), [0, 1, 0], [0, 0, -1], 0.06, -60, 230), to: 26 }] },
    { at: 29.4, title: "Eagle arms: cross", text: "Reach both arms forward at shoulder height, then cross the right arm over the left at the elbows.",
      keys: [k(2.4, E_FWD, "Arms forward"), k(5, CROSS, "Right elbow over the left")], focus: ["upperback"],
      cam: { yaw: 32, pitch: 9, dist: 1.6, target: [0, 1.12, 0.12], lens: 1.36 } },
    { at: 35.4, title: "Wrap, lift, hold", text: "Bend the elbows so the forearms point up, wrap them and bring the palms together. Lift the elbows to shoulder height and press them forward; feel the stretch between the shoulder blades. Shoulders down. Hold three breaths.",
      keys: [k(2.6, EAGLE, "Wrap, palms together"), k(5, EAGLE_LIFT, "Lift the elbows"), k(7, EAGLE_LIFT, "Hold · 3 breaths")], focus: ["upperback"] },
    { at: 61.2, title: "Switch the cross", text: "Unwind, then cross the left arm over the right. Wrap, palms together, lift the elbows. Hold three breaths.",
      keys: [k(2, E_FWD, "Unwind"), k(4.5, CROSS2, "Left elbow over the right"), k(7, EAGLE2, "Wrap"), k(9, EAGLE2_LIFT, "Lift the elbows"), k(11, EAGLE2_LIFT, "Hold · 3 breaths")], focus: ["upperback"],
      cam: { yaw: -32, pitch: 9, dist: 1.6, target: [0, 1.12, 0.12], lens: 1.36 } },
    { at: 82.7, title: "Release", text: "Release the arms and let the shoulders drop. This is where the screen hunch lives; let it go.",
      keys: [k(2.4, S_BASE, "Shoulders down")], cam: { yaw: 50, pitch: 6, dist: 1.6, target: [0, 1.05, 0.02], lens: 1.36 } },
  ],
};

// ---- 6. Chest opener at the cedar post -------------------------------------------------------

const POST = "#6b4528";
// Upper arm out at shoulder height, elbow bent 90°, forearm and palm flat on the post's inner face.
const ON_POST: HandSpec = { p: [-0.468, 1.705, -0.06], s: "world", pole: [-0.3, 0, -0.03], dir: [0, 1, 0], palm: [-1, 0, 0.05], curl: 0, spread: 0.1 };
const C_BASE = patch(STAND, { root: [0, 0.97, -0.03] });
const C_ON = patch(C_BASE, { hr: ON_POST });
const C_TURN = patch(C_ON, {
  root: [0.03, 0.97, 0.03], rot: [20, 0, 0], lumbar: [6, 0, 0], chest: [8, 0, 0], neck: [4, 0, 0],
  fl: { p: [0.17, 0.075, 0.12], pole: [0.34, 0, 1], dir: [0.45, 0, 1] }, fr: { p: [-0.05, 0.075, 0.02], pole: [0.34, 0, 1], dir: [0.2, 0, 1] },
});
const C_ON2 = mirror(C_ON), C_TURN2 = mirror(C_TURN);

const chestopen: Drill = {
  cam: { yaw: -18, pitch: 26, dist: 3.1, target: [0, 1.02, 0], lens: 1.36 },
  stage: [0, 0, 0],
  props: [
    { lo: [-0.75, 0, -0.18], hi: [-0.51, 2.6, 0.06], color: POST },
    { lo: [0.51, 0, -0.18], hi: [0.75, 2.6, 0.06], color: POST },
  ],
  thumb: 20,
  steps: [
    { at: 0, title: "Forearm on the post", text: "Stand beside a wall or door frame. Raise your right arm out to the side, bend the elbow to a right angle, and lay the forearm and palm flat against it, elbow at shoulder height, never higher.",
      keys: [k(1.5, C_BASE), k(5.5, C_ON, "Forearm flat, elbow at shoulder height")] },
    { at: 7.4, title: "Turn away, hold", text: "Gently turn your feet, hips and chest away from the arm until you feel a stretch across the front of the chest and shoulder. Keep the shoulder down and the back straight. Hold for thirty seconds.",
      keys: [k(4, C_TURN, "Turn away"), k(6, C_TURN, "Hold · 30 seconds")], focus: ["chest"],
      arrows: [{ pts: (s) => arc([s.pelvis.o[0], 1.0, s.pelvis.o[2]], [0, 0, 1], [1, 0, 0], 0.42, -10, 40), to: 5 }] },
    { at: 43, title: "Switch sides", text: "Come back to centre. Lay the left forearm on the other post, elbow at shoulder height, and turn away to the right. Hold thirty seconds.",
      keys: [k(2.2, C_BASE, "Back to centre"), k(5.6, C_ON2, "Left forearm on the post"), k(9.6, C_TURN2, "Turn away"), k(11.6, C_TURN2, "Hold · 30 seconds")], focus: ["chest"],
      cam: { yaw: 18, pitch: 26, dist: 3.1, target: [0, 1.02, 0], lens: 1.36 },
      arrows: [{ pts: (s) => arc([s.pelvis.o[0], 1.0, s.pelvis.o[2]], [0, 0, 1], [-1, 0, 0], 0.42, -10, 40), from: 5.6, to: 10.5 }] },
    { at: 76.7, title: "Release", text: "Release, lower the arm and let the shoulders settle. You round forward all day; this opens what the screen closes.",
      keys: [k(2.6, C_BASE, "Arms down")], cam: { yaw: 0, pitch: 22, dist: 3.1, target: [0, 1.02, 0], lens: 1.36 } },
  ],
};

// ---- 7. Legs up the wall -----------------------------------------------------------------

const WALL_X = 0.75;
const L_SIDE_SIT: PoseSpec = patch(STAND, {
  root: [0.48, 0.15, -0.02], rot: [-10, 0, 0], lumbar: [0, 8, 0], chest: [0, 6, 0],
  ...hands({ p: [-0.13, 0.36, 0.3], s: "world", pole: [-0.6, -0.2, -1], dir: [0, -0.4, 1], palm: [0, -0.9, -0.4], curl: 0.3, spread: 0.1 }),
  fr: { p: [0.36, 0.075, 0.42], pole: [0, 1, 0.4], dir: [-0.1, 0, 1] }, fl: { p: [0.56, 0.075, 0.4], pole: [0, 1, 0.4], dir: [0.1, 0, 1] },
});
const LIE_ARMS: PosePatch = hands({ p: [-0.4, -0.2, -0.09], s: "chest", pole: [0, 0, -1], dir: [-0.35, -1, 0], palm: [0, 0, 1], curl: 0.35, spread: 0.1 });
const L_SWING = patch(STAND, {
  root: [0.52, 0.17, 0], rot: [60, -55, 0], lumbar: [0, 10, 0], chest: [0, 8, 0], ...LIE_ARMS,
  fr: { p: [0.62, 0.55, 0.13], pole: [-0.3, 1, 0.3], dir: [-0.2, 0.6, 1] }, fl: { p: [0.66, 0.6, -0.05], pole: [-0.3, 1, 0.3], dir: [-0.2, 0.6, 1] },
});
const L_UP = patch(STAND, {
  root: [0.555, 0.14, 0], rot: [90, -90, 0], neck: [0, -8, 0], ...LIE_ARMS,
  fr: { p: [0.705, 0.98, 0.095], pole: [-1, 0, 0], dir: [-0.15, 1, 0.05] }, fl: { p: [0.705, 0.98, -0.095], pole: [-1, 0, 0], dir: [-0.15, 1, -0.05] },
});
const L_BEND = patch(L_UP, {
  fr: { p: [0.6, 0.5, 0.1], pole: [-1, 1, 0], dir: [-0.2, 0.3, 1] }, fl: { p: [0.62, 0.52, -0.1], pole: [-1, 1, 0], dir: [-0.2, 0.3, 1] },
});
const L_SIDE = patch(STAND, {
  root: [0.44, 0.17, 0], rot: [0, 0, 90], lumbar: [0, 12, 0], chest: [0, 10, 0], neck: [0, 8, 0],
  ...hands({ p: [-0.12, 0.25, 0.32], s: "chest", pole: [0, 0, -1], dir: [0, 1, 0.3], palm: [0, 0, -1], curl: 0.4, spread: 0 }),
  fr: { p: [0.42, 0.08, 0.36], pole: [0.2, 0, 1], dir: [0.6, 0, -0.1] }, fl: { p: [0.48, 0.2, 0.34], pole: [0.2, 0, 1], dir: [0.6, 0, -0.1] },
});

const legsup: Drill = {
  cam: { yaw: -6, pitch: 16, dist: 3.25, target: [0.05, 0.5, 0], lens: 1.36 },
  stage: [0.1, 0, 0],
  props: [
    { lo: [WALL_X, 0, -0.75], hi: [WALL_X + 0.12, 1.9, 0.75], color: "#8a6a4c" },
    { lo: [-1.15, 0, -0.34], hi: [WALL_X, 0.012, 0.34], color: "#4f7f74" },
  ],
  thumb: 30,
  steps: [
    { at: 0, title: "Sit beside the wall", text: "Sit sideways on the floor with one hip close to the wall, knees bent.",
      keys: [k(0, L_SIDE_SIT), k(2.8, L_SIDE_SIT, "Hip close to the wall")] },
    { at: 3.2, title: "Swing the legs up", text: "Lower onto your elbows and back while you swing both legs up the wall, pivoting on the base of the spine.",
      keys: [k(2.8, L_SWING, "Lie back, swing the legs"), k(5.6, L_UP, "Legs up the wall")], focus: ["legs"],
      arrows: [{ pts: () => arc([0.55, 0.15, 0.2], [0, 0, 1], [0, 1, 0], 0.55, 0, 85), to: 5.5 }] },
    { at: 9.5, title: "Settle", text: "Rest the hips a little away from the wall, legs up with soft knees, arms relaxed by your sides with the palms up.",
      keys: [k(1.5, L_UP, "Hips a little from the wall")], focus: ["legs"] },
    { at: 17.8, title: "Do nothing", text: "Now do nothing. Breathe slowly into the belly and let gravity drain the tiredness from your legs back toward your heart. Stay a few minutes; there's nothing to achieve here.",
      keys: [k(1, L_UP, "Breathe slowly")], focus: ["legs"] },
    { at: 269, title: "Come out slowly", text: "Slowly bend your knees, roll onto your right side and rest there a moment. Push up with your hands; the head comes up last.",
      keys: [k(3, L_BEND, "Bend the knees"), k(7, L_SIDE, "Roll to the side"), k(9, L_SIDE, "Rest a moment")] },
  ],
};

// ---- 8. Seated spinal twist ---------------------------------------------------------------

const T_TALL = patch(SIT, { root: [0, 0.605, 0], lumbar: [0, -3, 0], chest: [0, -2, 0] });
const T_RIGHT = patch(T_TALL, {
  lumbar: [-10, -3, 0], chest: [-30, -2, 0], neck: [-12, 0, 0], head: [-8, 0, 0],
  hr: { p: [-0.25, 0.8, -0.2], s: "world", pole: [-0.5, -0.4, 0.3], dir: [0.15, -0.35, -1], palm: [1, 0, 0], curl: 0.55, spread: 0 },
  hl: { p: [-0.1, 0.64, 0.29], s: "world", pole: [0.5, -0.3, 0.3], dir: [-0.45, -0.5, 0.75], palm: [0.5, -0.85, 0], curl: 0.3, spread: 0 },
});
const T_LEFT = mirror(T_RIGHT);

const twist: Drill = {
  cam: { yaw: 24, pitch: 32, dist: 2.25, target: [0, 0.84, 0.06], lens: 1.38 },
  stage: [0, 0, 0.1],
  props: CHAIR,
  thumb: 15,
  steps: [
    { at: 0, title: "Grow tall", text: "Sit tall at the front of the chair, both feet flat, knees pointing forward. Breathe in and lengthen up through the crown of the head.",
      keys: [k(1, SIT), k(4, T_TALL, "Inhale · grow tall")], focus: ["spine"] },
    { at: 5.5, title: "Turn to the right", text: "Breathe out and turn gently to the right: right hand on the chair back, left hand on the outside of the right knee. Turn from the belly; the head follows last. Hips and knees stay square. Hold three breaths.",
      keys: [k(4.5, T_RIGHT, "Exhale · turn right"), k(6.5, T_RIGHT, "Hold · 3 breaths")], focus: ["spine"],
      arrows: [{ pts: (s) => arc([0, s.waist[1] + 0.1, 0], [0, 0, 1], [-1, 0, 0], 0.32, 0, 45), to: 5 }] },
    { at: 33.6, title: "The other side", text: "Release to centre. Now turn to the left: left hand on the chair back, right hand on the outside of the left knee. Hold three breaths.",
      keys: [k(2.6, T_TALL, "Release to centre"), k(7, T_LEFT, "Exhale · turn left"), k(9, T_LEFT, "Hold · 3 breaths")], focus: ["spine"],
      cam: { yaw: -24, pitch: 32, dist: 2.25, target: [0, 0.84, 0.06], lens: 1.38 },
      arrows: [{ pts: (s) => arc([0, s.waist[1] + 0.1, 0], [0, 0, 1], [1, 0, 0], 0.32, 0, 45), from: 2.6, to: 7.5 }] },
    { at: 56.6, title: "Centre", text: "Release, and come back to centre. Sit tall.",
      keys: [k(2.6, T_TALL, "Sit tall")], cam: { yaw: 0, pitch: 30, dist: 2.25, target: [0, 0.82, 0.06], lens: 1.38 } },
  ],
};

export const DRILLS: Record<string, Drill> = {
  move_backext: backext,
  move_catcow: catcow,
  move_wrist: wrist,
  move_neck: neck,
  move_shoulder: shoulder,
  move_chestopen: chestopen,
  move_legsup: legsup,
  move_twist: twist,
};
