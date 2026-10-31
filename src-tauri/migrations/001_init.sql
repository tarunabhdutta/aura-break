-- AURA BREAK — schema v1. Runs once on first launch.
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE schema_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
INSERT INTO schema_meta(key,value) VALUES ('schema_version','1'),('app_version','0.1.0');

CREATE TABLE settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO settings(key,value) VALUES
    ('cycle_mode','52_17'), ('intensity','firm'), ('voice','en_female'),
    ('tier1_input','on'), ('tier2_webcam','off'), ('lockout_enabled','false'),
    ('work_start','11:00'), ('work_end','03:00'),
    ('wind_down_start','01:30'), ('wind_down_target','03:00'),
    ('wind_down_ramp_min_per_week','5'), ('warm_screen_auto','on'),
    ('onboarded','false');

CREATE TABLE physical_limitations (
    id         INTEGER PRIMARY KEY,
    region     TEXT NOT NULL,
    severity   TEXT NOT NULL DEFAULT 'moderate',
    note       TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Editable-but-mandatory routine items: meals + yoga class.
-- The user may move the time (user_min) within [window_start_min,window_end_min]
-- but mandatory=1 rows can never be deleted or fully skipped.
CREATE TABLE routine_anchors (
    id               INTEGER PRIMARY KEY,
    kind             TEXT NOT NULL,         -- breakfast|lunch|dinner|yoga
    label            TEXT NOT NULL,
    default_min      INTEGER NOT NULL,      -- preferred start (min from midnight)
    user_min         INTEGER,               -- user-customized start; NULL = use default
    window_start_min INTEGER NOT NULL,      -- earliest allowed
    window_end_min   INTEGER NOT NULL,      -- latest allowed
    min_duration_s   INTEGER NOT NULL,      -- enforced minimum block length
    days_mask        INTEGER NOT NULL DEFAULT 127,
    mandatory        INTEGER NOT NULL DEFAULT 1,
    requires_confirm INTEGER NOT NULL DEFAULT 0, -- yoga: user taps "start class"
    enabled          INTEGER NOT NULL DEFAULT 1
);
INSERT INTO routine_anchors
    (kind,label,default_min,window_start_min,window_end_min,min_duration_s,requires_confirm) VALUES
    ('breakfast','Breakfast', 600,  540,  720, 1200, 0),  -- 10:00, 09:00-12:00, 20min
    ('lunch',    'Lunch',     840,  720,  960, 1800, 0),  -- 14:00, 12:00-16:00, 30min
    ('dinner',   'Dinner',   1260, 1140, 1380, 1800, 0),  -- 21:00, 19:00-23:00, 30min
    ('yoga',     'Yoga class',960,  900, 1140, 3600, 1);  -- 16:00, 15:00-19:00, 60min, confirm

CREATE TABLE known_absences (
    id         INTEGER PRIMARY KEY,
    label      TEXT NOT NULL,
    days_mask  INTEGER NOT NULL DEFAULT 127,
    start_min  INTEGER NOT NULL,
    end_min    INTEGER NOT NULL,
    flexible   INTEGER NOT NULL DEFAULT 1,
    enabled    INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE focus_sessions (
    id         INTEGER PRIMARY KEY,
    started_at TEXT NOT NULL,
    ended_at   TEXT,
    duration_s INTEGER,
    cycle_mode TEXT NOT NULL,
    end_reason TEXT,
    avg_strain REAL
);

CREATE TABLE break_events (
    id           INTEGER PRIMARY KEY,
    focus_id     INTEGER REFERENCES focus_sessions(id),
    break_type   TEXT NOT NULL,
    source       TEXT NOT NULL,          -- auto|manual|scheduled|engine
    protocol_id  TEXT,
    label        TEXT,
    queued_at    TEXT NOT NULL,
    started_at   TEXT,
    ended_at     TEXT,
    duration_s   INTEGER,
    status       TEXT NOT NULL,          -- completed|skipped|snoozed|deferred|away
    skip_reason  TEXT,
    snooze_count INTEGER NOT NULL DEFAULT 0,
    tier_reached INTEGER,
    helpful      INTEGER
);
CREATE INDEX idx_break_events_time ON break_events(queued_at);

CREATE TABLE strain_samples (
    id              INTEGER PRIMARY KEY,
    ts              TEXT NOT NULL,
    strain_index    REAL NOT NULL,
    keystroke_rate  REAL,
    keystroke_var   REAL,
    backspace_ratio REAL,
    click_rate      REAL,
    cursor_velocity REAL,
    path_overshoot  REAL,
    active_app      TEXT,
    app_switches    INTEGER,
    blink_rate      REAL,
    posture_score   REAL
);
CREATE INDEX idx_strain_ts ON strain_samples(ts);

CREATE TABLE strain_baseline (
    signal     TEXT PRIMARY KEY,
    mean       REAL NOT NULL,
    stddev     REAL NOT NULL,
    sample_n   INTEGER NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE energy_reports (
    id     INTEGER PRIMARY KEY,
    ts     TEXT NOT NULL,
    energy INTEGER NOT NULL,
    flow   INTEGER
);

CREATE TABLE mood_checkins (
    id   INTEGER PRIMARY KEY,
    ts   TEXT NOT NULL,
    mood TEXT NOT NULL,
    note TEXT
);

CREATE TABLE hydration_log (
    id      INTEGER PRIMARY KEY,
    ts      TEXT NOT NULL,
    glasses INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE meal_log (
    id        INTEGER PRIMARY KEY,
    ts        TEXT NOT NULL,
    meal_type TEXT NOT NULL,
    on_time   INTEGER
);

CREATE TABLE winddown_progress (
    date                 TEXT PRIMARY KEY,
    target_bedtime       TEXT NOT NULL,
    actual_last_activity TEXT,
    winddown_done        INTEGER NOT NULL DEFAULT 0,
    breaths_done         TEXT
);

CREATE TABLE daily_summary (
    date              TEXT PRIMARY KEY,
    focus_seconds     INTEGER NOT NULL DEFAULT 0,
    breaks_taken      INTEGER NOT NULL DEFAULT 0,
    breaks_skipped    INTEGER NOT NULL DEFAULT 0,
    eye_drills_done   INTEGER NOT NULL DEFAULT 0,
    movement_done     INTEGER NOT NULL DEFAULT 0,
    hydration_glasses INTEGER NOT NULL DEFAULT 0,
    avg_strain        REAL,
    dominant_fatigue  TEXT,
    avg_energy        REAL
);

CREATE TABLE asset_manifest (
    rel_path TEXT PRIMARY KEY,
    sha256   TEXT NOT NULL,
    bytes    INTEGER NOT NULL
);
