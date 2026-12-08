"""RICH VERSION (183 distinct lines, 4,300 characters) - kept for when the ElevenLabs plan has the credits.
The active, lean version is vo_cues.py.

The guide's spoken line that runs THROUGH every session, not only at its start.

Each session's base voice (assets/vo/<id>.ogg, built from vo_scripts.txt) says the setup and the key
instructions, then goes silent for long stretches while the figure keeps moving. These cues are laid into
those stretches at exact seconds from the start of the session, so the guide keeps talking until the end:
form reminders, breath counts, "up / down / left / right" on the beat of the picture, rep counts, timers.

CUES[session] = [(seconds from the start, line), ...]
The same line can be used in many places; each distinct line is recorded once (see take_id).

Timing rules this file follows (checked by `python scripts/build_audio.py --voice-only`, which refuses to
build if a cue would run over a line the base voice already speaks, or over another cue):
  - the drills in src/components/body/drills.ts own the movement: the cue sits on the beat of the move it names
  - the base voice lines were measured from the shipped files (silence below -48 dB), see MEASURED below
  - a cue starts about 0.3 s ahead of the move it names, so the voice leads and the body follows
"""
import hashlib


def take_id(text: str) -> str:
    return "f_" + hashlib.sha1(text.encode("utf-8")).hexdigest()[:10]


# Inhale / exhale lines for the 10-second cat-cow loop, rotated so it never sounds like a loop.
_IN = ["Inhale, open into Cow.", "Inhale, lift the chest.", "Breathe in, lengthen up.", "Inhale, lift the gaze."]
_OUT = ["Exhale, round into Cat.", "Exhale, chin to chest.", "Breathe out, draw the navel in.", "Exhale, let the spine round."]

_catcow = [(11.0, "Feel the chest open."), (22.8, "Feel the back widen."), (32.65, _OUT[0])]
for _n in range(1, 6):
    _catcow.append((27.2 + 10 * _n + 0.1, _IN[_n % 4]))
    _catcow.append((27.2 + 10 * _n + 5.1, _OUT[_n % 4]))
_catcow += [(87.3, _IN[2]), (90.1, "Nice and easy.")]  # "And slowly, come back." ran into the closing line at 92.8

CUES = {
    "eye_202020": [
        (15.4, "Keep your gaze far away."),
        (19.6, "Let your shoulders drop."),
        (23.6, "Soft eyes. Nothing to focus on."),
        (28.4, "Just a few more seconds."),
    ],
    "eye_palming": [
        (3.4, "Faster. Build the heat."),
        (6.0, "Feel them warming up."),
        (25.0, "Stay here. Let the darkness be soft."),
        (30.5, "Feel the warmth of your palms."),
        (36.0, "Breathe slowly. Let the eyes rest."),
        (41.5, "With every breath, the eyes soften a little more."),
        (47.5, "Nothing to see. Nothing to do."),
        (52.5, "Just a few more breaths."),
    ],
    "eye_figure8": [
        (9.3, "Follow the curve slowly."),
        (12.3, "Smooth and even. Don't rush."),
        (15.65, "Keep the head still."),
        (21.0, "Same slow curve, the opposite way."),
        (25.0, "Keep the face relaxed."),
        (35.4, "Left."), (37.4, "Right."), (39.4, "Left."), (41.4, "Right."),
        (47.9, "Up."), (49.9, "Down."), (51.9, "Up."),
    ],
    "eye_blink": [
        (11.7, "Five."),
        (17.2, "Ten. Keep them soft."),
        (22.7, "Fifteen. Nearly there."),
        (27.0, "Last few."),
        (39.8, "Three."), (44.6, "Five."), (49.4, "Seven."), (54.2, "Nine."),
        (56.6, "And the last one."),
    ],
    "eye_trataka": [
        (18, "Keep the gaze soft on the tip of the flame."),
        (36, "No strain. Let the breath be easy."),
        (56, "If the eyes water, let them. That is the cleanse."),
        (80, "Blink if you need to, then return to the flame."),
        (104, "Stay steady. Just the flame, and the breath."),
        (128, "A little longer. You are doing well."),
        (150, "In a moment, we will close the eyes."),
        (174, "See the flame in your mind's eye."),
        (196, "Let the image fade by itself."),
        (218, "Watch it soften, and then let it go."),
        (240, "Rest here, eyes closed, breathing slowly."),
    ],
    "move_backext": [
        (7.4, "Palms flat on the lower back."),
        (22.3, "First breath, slow."),
        (27.0, "Second breath."),
        (31.3, "Third breath."),
        (39.2, "Hips forward, lean back."), (43.0, "Hold. Breathe."), (47.2, "And rise."),
        (53.2, "Hips forward, lean back."), (57.0, "Hold. Breathe."), (61.2, "And rise."),
    ],
    "move_catcow": _catcow,
    "move_wrist": [
        (6.1, "Fist."), (7.7, "Open."), (9.4, "Fist."), (10.9, "Open."), (12.6, "Fist."),
        (14.1, "Open."), (15.7, "Fist."), (17.3, "Open."), (19.0, "Fist."),
        (23.95, "Two."), (26.1, "Three."), (28.25, "Four."), (30.4, "Five."),
        (32.3, "Now the other way."),
        (34.7, "Two."), (36.85, "Three."), (39.0, "Four."), (41.15, "Five."),
        (53.0, "Palms pressed together."),
        (57.0, "Breathe slowly."),
        (61.5, "Feel the stretch under the forearms."),
        (66.0, "Keep the shoulders down."),
        (70.0, "Slow breaths. Stay here."),
        (74.0, "Almost done."),
        (83.5, "Lift the elbows gently."),
        (88.0, "Shoulders stay down."),
        (92.5, "Breathe slowly into the stretch."),
        (97.0, "Stay with it."),
        (101.0, "Nice and easy."),
        (104.5, "Almost there."),
    ],
    "move_neck": [
        (6.4, "Keep the shoulder low."),
        (9.3, "Feel the long stretch along the side."),
        (26.8, "Chin down, roll to the left."), (29.6, "Never roll the head back."), (32.2, "And back, to the right."),
        (38.0, "Chin down, roll to the left."), (40.75, "Keep the shoulders soft."), (43.4, "And back, to the right."),
        (49.2, "Chin down, roll to the left."), (51.95, "Breathe slowly."), (54.6, "And back, to the right."),
        (58.8, "Return to centre. Breathe."),
        (72.8, "Now look down."),
        (77.0, "Back to centre."),
        (80.4, "Look left."),
        (84.6, "Centre."),
        (88.0, "Look right."),
        (92.2, "Centre."),
        (96.0, "And up, gently."),
    ],
    "move_shoulder": [
        (5.2, "Up, back, and down."),
        (9.6, "Again. Up, back, down."),
        (14.0, "Nice and slow. Up, back, down."),
        (18.85, "Big, slow circles."),
        (22.8, "Up, back, and down."),
        (27.0, "And relax."),
        (41.8, "First breath."),
        (44.5, "Second breath."),
        (49.0, "Third breath."),
        (54.0, "Keep the shoulders down."),
        (57.5, "Slowly unwind."),
        (63.0, "Cross the left arm over the right."),
        (67.2, "Wrap, palms together."),
        (70.0, "Lift the elbows."),
        (73.0, "Three slow breaths."),
        (77.5, "Stay tall."),
        (80.5, "And release."),
    ],
    "move_chestopen": [
        (14.0, "Breathe slowly. Shoulder down."),
        (19.0, "Keep the chest open."),
        (23.4, "Ten seconds."),
        (28.0, "Relax the jaw. Keep breathing."),
        (33.4, "Twenty seconds."),
        (38.4, "Five more seconds."),
        (46.0, "Left forearm on the post, elbow at shoulder height."),
        (50.5, "Now turn away to the right."),
        (56.0, "Breathe slowly. Shoulder down."),
        (61.0, "Feel the chest open."),
        (66.0, "Keep the back straight."),
        (70.5, "A few more breaths."),
        (74.0, "Almost done."),
    ],
    "move_legsup": [
        (10.0, "Hips a little away from the wall."),
        (13.2, "Arms relaxed, palms up."),
        (30.5, "Let the legs be heavy."),
        (45.0, "Breathe slowly into the belly."),
        (62.0, "Let gravity do the work."),
        (76.0, "Soft face. Soft hands."),
        (88.7, "One minute."),
        (104.0, "Let the tiredness drain away."),
        (120.0, "Slow belly breaths."),
        (135.0, "If the mind wanders, come back to the breath."),
        (148.7, "Two minutes."),
        (165.0, "Legs heavy. Hips heavy."),
        (180.0, "Feel the floor holding you."),
        (195.0, "Just breathing."),
        (208.7, "Three minutes."),
        (225.0, "Let everything go quiet."),
        (240.0, "A little longer. You are doing well."),
        (252.0, "In a moment, we will come out slowly."),
        (262.0, "Get ready to bend the knees."),
    ],
    "move_twist": [
        (18.0, "Stay tall. Breathe slowly."),
        (22.0, "Second breath."),
        (26.0, "Keep the hips and knees square."),
        (30.0, "Last breath, then release."),
        (38.5, "Breathe out and turn to the left."),
        (42.0, "Hold. Three breaths."),
        (46.0, "Stay tall through the spine."),
        (49.8, "Hips and knees stay square."),
        (53.2, "Last breath, then release."),
    ],
    "med_bodyscan": [
        (25, "Let your eyes close, or soften your gaze."),
        (40, "Take a slow breath in, and out."),
        (76, "Notice any warmth, or tingling, or nothing at all."),
        (95, "Just noticing, without changing anything."),
        (135, "Let the eyes sink back."),
        (155, "Softening, breath by breath."),
        (197, "Let the teeth part a little."),
        (217, "Throat open, breath easy."),
        (258, "Let them melt downward."),
        (276, "Weight sinking, breath by breath."),
        (315, "Feel the heaviness of each arm."),
        (335, "Fingers soft, resting."),
        (380, "Nothing to do. It breathes itself."),
        (402, "Feel the gentle rise and fall."),
        (445, "Soft belly. No holding."),
        (468, "Each breath arriving, and leaving."),
        (512, "Feel the support beneath you."),
        (535, "Let the back widen and rest."),
        (578, "Heavy, and held."),
        (598, "Let go of the effort to hold yourself up."),
        (640, "Long, heavy, warm."),
        (660, "Let the legs sink."),
        (700, "Each toe, resting."),
        (720, "Let the feet go quiet."),
        (760, "Resting, breathing, complete."),
        (782, "Let the whole body be soft and heavy."),
        (800, "In a moment, we will return slowly."),
    ],
    "med_nidra11": [
        (27, "Feel the whole body, held by the floor."),
        (41, "Let the breath move on its own."),
        (74, "Just notice."),
        (108, "Stay with the sensation."),
        (145, "Let the arm grow heavy."),
        (178, "Breathing slowly."),
        (216, "Soft, and quiet."),
        (255, "Let the leg grow heavy."),
        (296, "Nothing to change."),
        (311, "If the mind wanders, gently come back."),
        (346, "Let go a little more with each breath."),
        (366, "If you drift, that is the practice working."),
        (412, "Feel the heaviness spreading."),
        (430, "There is nothing to achieve."),
        (472, "Now the lightness."),
        (493, "Let the breath carry you."),
        (536, "Rest here."),
        (556, "Just watching the breath."),
        (578, "You are doing well."),
    ],
}

# The base voice lines, measured from the shipped files. Used to keep every cue clear of them.
# (Rebuilt from the files themselves by build_audio.py, so this is only a note for the reader.)
MEASURED = {
    "eye_202020": [(0.0, 13.1), (33.5, 36.8)],
    "eye_palming": [(0.0, 2.8), (9.1, 23.2), (58.5, 63.6)],
    "eye_figure8": [(0.0, 7.4), (17.7, 19.2), (29.5, 34.1), (42.5, 46.0), (54.4, 56.1)],
    "eye_blink": [(0.1, 6.9), (29.2, 34.5), (58.9, 63.9)],
    "eye_trataka": [(0.0, 12.1), (162.5, 167.2), (257.5, 263.6)],
    "move_backext": [(0.0, 6.9), (11.2, 21.2), (35.6, 37.9), (64.2, 70.2)],
    "move_catcow": [(0.0, 10.2), (15.6, 21.9), (27.2, 32.2), (92.8, 95.4)],
    "move_wrist": [(0.1, 4.9), (20.2, 23.4), (43.8, 51.9), (77.2, 82.1), (107.4, 111.9)],
    "move_neck": [(0.0, 5.3), (13.6, 22.4), (62.8, 70.4), (100.8, 104.0)],
    "move_shoulder": [(0.0, 4.1), (29.4, 40.8), (61.2, 62.4), (82.7, 86.4)],
    "move_chestopen": [(0.0, 12.6), (43.0, 44.4), (76.7, 82.1)],
    "move_legsup": [(0.0, 9.5), (17.8, 28.7), (269.0, 275.2)],
    "move_twist": [(0.0, 17.2), (33.6, 36.2), (56.6, 59.0)],
}

# Every distinct line, in order of first use.
def all_lines():
    seen = {}
    for cues in CUES.values():
        for _, text in cues:
            seen.setdefault(text, take_id(text))
    return seen


if __name__ == "__main__":
    lines = all_lines()
    print(f"{sum(len(c) for c in CUES.values())} cues across {len(CUES)} sessions, {len(lines)} distinct lines")
    for tid, text in ((v, k) for k, v in lines.items()):
        print(tid, text)
