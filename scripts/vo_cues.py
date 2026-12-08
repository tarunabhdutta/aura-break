"""The guide's spoken line that runs THROUGH every session, not only at its start.   (LEAN SET)

Each session's base voice (assets/vo/<id>.ogg, built from vo_scripts.txt) says the setup and the key
instructions, then goes silent for long stretches while the figure keeps moving. These cues are laid into
those stretches at exact seconds from the start of the session, so the guide keeps talking until the end:
form reminders, breath counts, "up / down / left / right" on the beat of the picture, rep counts, timers.

CUES[session] = [(seconds from the start, line), ...]
The same line is recorded once and used in many places (see take_id).

LEAN: the ElevenLabs plan had 2,128 characters left until 26 Nov 2026, so this set reuses a small stock of
short lines (about 2,000 characters in all). vo_cues_rich.py is the fuller script (183 lines) for when the
credits allow it; switching is a matter of recording its lines and pointing build_audio.py at it.

Timing rules (checked by `python scripts/build_audio.py --voice-only`, which refuses to build if a cue would run
over a line the base voice already speaks, or over another cue):
  - the drills in src/components/body/drills.ts own the movement: the cue sits on the beat of the move it names
  - the base voice lines were measured from the shipped files, see MEASURED below
  - a cue starts about 0.3 s ahead of the move it names, so the voice leads and the body follows
"""
import hashlib


def take_id(text: str) -> str:
    return "f_" + hashlib.sha1(text.encode("utf-8")).hexdigest()[:10]


# Stock lines for the long, quiet sessions.
BREATHE, STEADY, EASY, ALMOST = "Breathe slowly.", "Stay with it.", "Nice and easy.", "Almost there."
SHOULDERS, EYES, GAZE, WELL = "Shoulders down.", "Soft eyes.", "Keep your gaze steady.", "You are doing well."
MORE, NOTICE, TALL, STRETCH = "Let go a little more.", "Just notice.", "Stay tall.", "Feel the stretch."
HEAVY, QUIET, REST, BACK = "Let the body grow heavy.", "Let everything go quiet.", "Rest here.", "Gently come back to the breath."
NOTHING, BELLY, FLOOR = "Nothing to do.", "Soft belly.", "Feel the floor holding you."
BREATH1, BREATH2, BREATH3 = "First breath.", "Second breath.", "Third breath."
OPEN_CHEST, ELBOWS, UNWIND = "Keep the chest open.", "Lift the elbows gently.", "Slowly unwind."
SQUARE, LAST, SMOOTH = "Hips and knees stay square.", "Last breath, then release.", "Slow and smooth."

_IN = ["Inhale, Cow.", "Lift the chest."]
_OUT = ["Exhale, Cat.", "Round the spine."]

_catcow = [(11.0, OPEN_CHEST), (22.8, BREATHE), (32.65, _OUT[0])]
for _n in range(1, 6):
    _catcow.append((27.2 + 10 * _n + 0.1, _IN[0] if _n % 2 else _IN[1]))
    _catcow.append((27.2 + 10 * _n + 5.1, _OUT[0] if _n % 2 else _OUT[1]))
_catcow += [(87.3, _IN[0]), (90.0, EASY)]

_lift = "Chin down, roll to the left."
_back = "And back, to the right."

CUES = {
    "eye_202020": [(15.4, GAZE), (19.6, SHOULDERS), (23.6, EYES), (28.4, ALMOST)],
    "eye_palming": [
        (3.4, "Faster. Build the heat."), (6.0, EASY),
        (25.0, "Stay here."), (30.5, BREATHE), (36.0, EYES), (41.5, MORE), (47.5, NOTHING), (52.5, "A few more breaths."),
    ],
    "eye_figure8": [
        (9.3, SMOOTH), (12.3, "Keep the head still."), (15.0, EASY),
        (21.0, "Now the other way."), (25.0, EYES),
        (35.4, "Left."), (37.4, "Right."), (39.4, "Left."), (41.4, "Right."),
        (47.9, "Up."), (49.9, "Down."), (51.9, "Up."),
    ],
    "eye_blink": [
        (11.7, "Five."), (17.2, "Ten."), (22.7, "Fifteen."), (27.0, ALMOST),
        (39.8, "Three."), (44.6, "Five."), (49.4, "Seven."), (54.2, "Nine."), (56.6, "Last one."),
    ],
    "eye_trataka": [
        (18, GAZE), (36, "Let the breath be easy."), (56, "If the eyes water, that is the cleanse."),
        (80, "Blink if you need to."), (104, STEADY), (128, WELL),
        (150, "In a moment, we will close the eyes."),
        (174, "See the flame in your mind's eye."), (196, "Watch the image fade."), (218, MORE),
        (240, "Eyes closed. Breathing slowly."),
    ],
    "move_backext": [
        (7.4, SHOULDERS),
        (22.3, BREATH1), (27.0, BREATH2), (31.3, BREATH3),
        (39.2, "Hips forward, lean back."), (43.0, "Hold."), (47.2, "And rise."),
        (53.2, "Hips forward, lean back."), (57.0, "Hold."), (61.2, "And rise."),
    ],
    "move_catcow": _catcow,
    "move_wrist": [
        (6.1, "Fist."), (7.7, "Open."), (9.4, "Fist."), (10.9, "Open."), (12.6, "Fist."),
        (14.1, "Open."), (15.7, "Fist."), (17.3, "Open."), (19.0, "Fist."),
        (23.95, "Two."), (26.1, "Three."), (28.25, "Four."), (30.4, "Five."),
        (32.3, "Now the other way."),
        (34.7, "Two."), (36.85, "Three."), (39.0, "Four."), (41.15, "Five."),
        (53.0, "Palms pressed together."), (57.0, BREATHE), (61.5, STRETCH), (66.0, SHOULDERS), (70.0, STEADY), (74.0, ALMOST),
        (83.5, ELBOWS), (88.0, SHOULDERS), (92.5, BREATHE), (97.0, STEADY), (101.0, EASY), (104.5, ALMOST),
    ],
    "move_neck": [
        (6.4, SHOULDERS), (9.3, STRETCH),
        (26.8, _lift), (29.9, SMOOTH), (32.5, _back),
        (38.0, _lift), (40.9, SHOULDERS), (43.4, _back),
        (49.2, _lift), (52.2, BREATHE), (54.6, _back),
        (58.8, "Back to centre."),
        (72.8, "Look down."), (77.0, "Centre."), (80.4, "Look left."), (84.6, "Centre."),
        (88.0, "Look right."), (92.2, "Centre."), (96.0, "Look up."),
    ],
    "move_shoulder": [
        (5.2, "Up, back, and down."), (9.6, "Up, back, and down."), (14.0, SMOOTH),
        (18.4, "Up, back, and down."), (22.8, "Up, back, and down."), (27.0, "And relax."),
        (41.8, BREATH1), (44.5, BREATH2), (49.0, BREATH3), (54.0, SHOULDERS), (57.5, UNWIND),
        (63.0, "Cross the left arm over the right."), (67.2, "Wrap, palms together."), (70.0, ELBOWS),
        (73.0, BREATHE), (77.5, TALL), (80.5, "And release."),
    ],
    "move_chestopen": [
        (14.0, BREATHE), (19.0, OPEN_CHEST), (23.4, "Ten seconds."), (28.0, "Soft jaw. Keep breathing."),
        (33.4, "Twenty seconds."), (38.4, ALMOST),
        (46.0, "Left forearm on the post."), (50.5, "Now turn away to the right."),
        (56.0, BREATHE), (61.0, OPEN_CHEST), (66.0, TALL), (70.5, "A few more breaths."), (74.0, ALMOST),
    ],
    "move_legsup": [
        (10.0, "Settle in."), (13.2, "Arms relaxed, palms up."),
        (30.5, "Let the legs be heavy."), (45.0, BREATHE), (62.0, QUIET), (76.0, "Soft face. Soft hands."),
        (88.7, "One minute."), (104.0, NOTICE), (120.0, BREATHE), (135.0, BACK),
        (148.7, "Two minutes."), (165.0, "Let the legs be heavy."), (180.0, FLOOR), (195.0, REST),
        (208.7, "Three minutes."), (225.0, QUIET), (240.0, WELL),
        (252.0, "In a moment, we will come out slowly."), (262.0, "Ready to bend the knees."),
    ],
    "move_twist": [
        (18.0, TALL), (22.0, BREATH2), (26.0, SQUARE), (30.0, LAST),
        (38.5, "Turn to the left."), (42.0, "Hold."), (46.0, TALL), (49.8, SQUARE), (53.2, LAST),
    ],
    "med_bodyscan": [
        (25, EYES), (40, BREATHE), (76, NOTICE), (95, NOTHING), (135, MORE), (155, EASY),
        (197, REST), (217, BREATHE), (258, MORE), (276, HEAVY), (315, HEAVY), (335, NOTICE),
        (380, NOTHING), (402, BREATHE), (445, BELLY), (468, STEADY), (512, FLOOR), (535, MORE),
        (578, HEAVY), (598, REST), (640, NOTICE), (660, MORE), (700, EASY), (720, QUIET),
        (760, WELL), (782, HEAVY), (800, "In a moment, we will return slowly."),
    ],
    "med_nidra11": [
        (27, FLOOR), (41, BREATHE), (74, NOTICE), (108, STEADY), (145, HEAVY), (178, BREATHE),
        (216, QUIET), (255, HEAVY), (296, NOTHING), (311, BACK), (346, MORE),
        (366, "If you drift, that is the practice working."), (412, HEAVY), (430, NOTHING),
        (472, "Now the lightness."), (493, BREATHE), (536, REST), (556, NOTICE), (578, WELL),
    ],
}

# The base voice lines, measured from the shipped files. Used to keep every cue clear of them.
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


def all_lines():
    """Every distinct line, in order of first use: {text: take_id}."""
    seen = {}
    for cues in CUES.values():
        for _, text in cues:
            seen.setdefault(text, take_id(text))
    return seen


if __name__ == "__main__":
    lines = all_lines()
    chars = sum(len(t) for t in lines)
    print(f"{sum(len(c) for c in CUES.values())} cues across {len(CUES)} sessions, {len(lines)} distinct lines, {chars} characters")
