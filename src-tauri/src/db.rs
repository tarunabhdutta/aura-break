// SQLite layer. Statically linked (rusqlite "bundled") — no system dependency.
use anyhow::Result;
use rusqlite::Connection;
use std::path::{Path, PathBuf};

pub struct Db {
    conn: Connection,
}

/// %APPDATA%/AuraBreak/  — or, in portable mode, <install>/data/.
pub fn data_dir() -> Option<PathBuf> {
    if let Ok(portable) = std::env::var("AURABREAK_PORTABLE_DATA") {
        return Some(PathBuf::from(portable));
    }
    let appdata = std::env::var("APPDATA").ok()?;
    Some(PathBuf::from(appdata).join("AuraBreak"))
}

impl Db {
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        let mut db = Db { conn };
        db.migrate()?;
        Ok(db)
    }

    fn migrate(&mut self) -> Result<()> {
        let has_schema: bool = self
            .conn
            .query_row(
                "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='schema_meta'",
                [],
                |r| r.get::<_, i64>(0),
            )
            .map(|n| n > 0)
            .unwrap_or(false);
        if !has_schema {
            let sql = include_str!("../migrations/001_init.sql");
            self.conn.execute_batch(sql)?;
            log::info!("database initialized at schema v1");
        }
        Ok(())
    }

    pub fn conn(&self) -> &Connection {
        &self.conn
    }

    // ---- settings ----------------------------------------------------
    pub fn get_setting(&self, key: &str) -> Option<String> {
        self.conn
            .query_row("SELECT value FROM settings WHERE key=?1", [key], |r| {
                r.get(0)
            })
            .ok()
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<()> {
        self.conn.execute(
            "INSERT INTO settings(key,value,updated_at) VALUES(?1,?2,datetime('now'))
             ON CONFLICT(key) DO UPDATE SET value=?2, updated_at=datetime('now')",
            (key, value),
        )?;
        Ok(())
    }

    // ---- break events ------------------------------------------------
    pub fn insert_break_event(
        &self,
        break_type: &str,
        source: &str,
        protocol_id: Option<&str>,
        label: Option<&str>,
        status: &str,
    ) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO break_events
               (break_type,source,protocol_id,label,queued_at,status)
             VALUES (?1,?2,?3,?4,datetime('now'),?5)",
            (break_type, source, protocol_id, label, status),
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn finish_break_event(
        &self,
        id: i64,
        status: &str,
        duration_s: i64,
        helpful: Option<i64>,
    ) -> Result<()> {
        self.conn.execute(
            "UPDATE break_events
               SET status=?2, ended_at=datetime('now'), duration_s=?3, helpful=?4
             WHERE id=?1",
            (id, status, duration_s, helpful),
        )?;
        Ok(())
    }

    pub fn record_skip(&self, id: i64, reason: &str) -> Result<()> {
        self.conn.execute(
            "UPDATE break_events SET status='skipped', skip_reason=?2 WHERE id=?1",
            (id, reason),
        )?;
        Ok(())
    }

    // ---- strain samples ----------------------------------------------
    pub fn insert_strain_sample(&self, s: &crate::strain_engine::StrainSample) -> Result<()> {
        self.conn.execute(
            "INSERT INTO strain_samples
               (ts,strain_index,keystroke_rate,keystroke_var,backspace_ratio,
                click_rate,cursor_velocity,path_overshoot,active_app,app_switches,
                blink_rate,posture_score)
             VALUES (datetime('now'),?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            rusqlite::params![
                s.strain_index, s.keystroke_rate, s.keystroke_var, s.backspace_ratio,
                s.click_rate, s.cursor_velocity, s.path_overshoot, s.active_app,
                s.app_switches, s.blink_rate, s.posture_score
            ],
        )?;
        Ok(())
    }

    // ---- trackers ----------------------------------------------------
    pub fn log_hydration(&self, glasses: i64) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO hydration_log(ts,glasses) VALUES(datetime('now'),?1)",
            [glasses],
        )?;
        let total: i64 = self.conn.query_row(
            "SELECT COALESCE(SUM(glasses),0) FROM hydration_log WHERE date(ts)=date('now')",
            [], |r| r.get(0),
        )?;
        Ok(total)
    }

    pub fn log_meal(&self, meal_type: &str, on_time: bool) -> Result<()> {
        self.conn.execute(
            "INSERT INTO meal_log(ts,meal_type,on_time) VALUES(datetime('now'),?1,?2)",
            (meal_type, on_time as i64),
        )?;
        Ok(())
    }

    pub fn log_energy(&self, energy: i64, flow: Option<i64>) -> Result<()> {
        self.conn.execute(
            "INSERT INTO energy_reports(ts,energy,flow) VALUES(datetime('now'),?1,?2)",
            (energy, flow),
        )?;
        Ok(())
    }

    pub fn log_mood(&self, mood: &str, note: Option<&str>) -> Result<()> {
        self.conn.execute(
            "INSERT INTO mood_checkins(ts,mood,note) VALUES(datetime('now'),?1,?2)",
            (mood, note),
        )?;
        Ok(())
    }
}
