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

/// If the database file is gone but a dated backup exists, put the newest backup back before opening.
/// Returns the backup used, if any. Never overwrites an existing database.
pub fn restore_if_missing(db_path: &Path, backups: &Path) -> Option<PathBuf> {
    if db_path.exists() {
        return None;
    }
    let mut all: Vec<PathBuf> = std::fs::read_dir(backups)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().and_then(|e| e.to_str()) == Some("sqlite"))
        .collect();
    all.sort();
    let newest = all.pop()?;
    std::fs::copy(&newest, db_path).ok()?;
    Some(newest)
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

    /// One consistent snapshot per calendar day in `dir` (data_YYYY-MM-DD.sqlite), the newest 14 kept.
    /// `VACUUM INTO` reads through the write-ahead log, so the copy holds everything saved so far.
    pub fn backup(&self, dir: &Path) -> Result<()> {
        std::fs::create_dir_all(dir)?;
        let today: String = self.conn.query_row("SELECT date('now','localtime')", [], |r| r.get(0))?;
        let target = dir.join(format!("data_{today}.sqlite"));
        let tmp = dir.join(format!("data_{today}.sqlite.tmp"));
        let _ = std::fs::remove_file(&tmp);
        self.conn.execute("VACUUM INTO ?1", [tmp.to_string_lossy().as_ref()])?;
        // today's snapshot is refreshed on every start and every 6 hours, so it always holds the day's latest
        let _ = std::fs::remove_file(&target);
        std::fs::rename(&tmp, &target)?;
        let mut all: Vec<_> = std::fs::read_dir(dir)?
            .flatten()
            .map(|e| e.path())
            .filter(|p| p.extension().and_then(|e| e.to_str()) == Some("sqlite"))
            .collect();
        all.sort();
        while all.len() > 14 {
            let _ = std::fs::remove_file(all.remove(0));
        }
        Ok(())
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
        // Later settings. Safe on every launch: existing choices are kept.
        self.conn.execute_batch(
            "DELETE FROM settings WHERE key IN ('tier2_webcam','voice');
             INSERT OR IGNORE INTO settings(key,value) VALUES
                ('voice_on','on'), ('ambient','auto'),
                ('voice_volume','1.0'), ('ambient_volume','0.4'), ('valley_music','off'),
                ('sfx_on','on'), ('sfx_volume','0.7'),
                ('water_on','on'), ('water_every_min','60'), ('water_goal','8');",
        )?;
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
                click_rate,cursor_velocity,path_overshoot,active_app,app_switches)
             VALUES (datetime('now'),?1,?2,?3,?4,?5,?6,?7,?8,?9)",
            rusqlite::params![
                s.strain_index, s.keystroke_rate, s.keystroke_var, s.backspace_ratio,
                s.click_rate, s.cursor_velocity, s.path_overshoot, s.active_app,
                s.app_switches
            ],
        )?;
        Ok(())
    }

    // ---- focus time --------------------------------------------------
    /// Add focus seconds to today's running total.
    pub fn add_focus(&self, seconds: i64, cycle_mode: &str) -> Result<()> {
        let changed = self.conn.execute(
            "UPDATE focus_sessions SET duration_s=duration_s+?1, ended_at=datetime('now')
             WHERE date(started_at,'localtime')=date('now','localtime')",
            [seconds],
        )?;
        if changed == 0 {
            self.conn.execute(
                "INSERT INTO focus_sessions(started_at,ended_at,duration_s,cycle_mode)
                 VALUES (datetime('now'),datetime('now'),?1,?2)",
                (seconds, cycle_mode),
            )?;
        }
        Ok(())
    }

    // ---- strain baseline -----------------------------------------------
    pub fn save_baseline(&self, rows: &[(&'static str, f64, u32)]) -> Result<()> {
        for (signal, mean, n) in rows {
            self.conn.execute(
                "INSERT INTO strain_baseline(signal,mean,stddev,sample_n,updated_at)
                 VALUES(?1,?2,0,?3,datetime('now'))
                 ON CONFLICT(signal) DO UPDATE SET mean=?2, sample_n=?3, updated_at=datetime('now')",
                (signal, mean, n),
            )?;
        }
        Ok(())
    }

    pub fn load_baseline(&self) -> Vec<(String, f64, u32)> {
        let Ok(mut stmt) = self.conn.prepare("SELECT signal,mean,sample_n FROM strain_baseline") else {
            return Vec::new();
        };
        let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)));
        rows.map(|it| it.flatten().collect()).unwrap_or_default()
    }

    // ---- trackers ----------------------------------------------------
    pub fn log_hydration(&self, glasses: i64) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO hydration_log(ts,glasses) VALUES(datetime('now'),?1)",
            [glasses],
        )?;
        let total: i64 = self.conn.query_row(
            "SELECT COALESCE(SUM(glasses),0) FROM hydration_log WHERE date(ts,'localtime')=date('now','localtime')",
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

#[cfg(test)]
mod backup_tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("aurabreak_{name}_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    // A backup must hold the records, and must bring them back if the database file disappears.
    #[test]
    fn backup_restores_records_after_the_database_is_lost() {
        let dir = scratch("restore");
        let (dbp, bk) = (dir.join("data.sqlite"), dir.join("backups"));
        {
            let db = Db::open(&dbp).unwrap();
            db.set_setting("onboarded", "true").unwrap();
            db.insert_break_event("micro", "engine", Some("eye.palming"), None, "queued").unwrap();
            db.backup(&bk).unwrap();
        }
        for f in ["data.sqlite", "data.sqlite-wal", "data.sqlite-shm"] {
            let _ = std::fs::remove_file(dir.join(f));
        }
        assert!(restore_if_missing(&dbp, &bk).is_some());
        let db = Db::open(&dbp).unwrap();
        assert_eq!(db.get_setting("onboarded").as_deref(), Some("true"));
        let n: i64 = db.conn().query_row("SELECT count(*) FROM break_events", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 1);
        let _ = std::fs::remove_dir_all(&dir);
    }

    // An existing database is never overwritten, and only the newest 14 backups are kept.
    #[test]
    fn restore_never_overwrites_and_old_backups_are_trimmed() {
        let dir = scratch("trim");
        let (dbp, bk) = (dir.join("data.sqlite"), dir.join("backups"));
        let db = Db::open(&dbp).unwrap();
        db.set_setting("k", "live").unwrap();
        std::fs::create_dir_all(&bk).unwrap();
        for d in 1..=20 {
            std::fs::write(bk.join(format!("data_2026-10-{d:02}.sqlite")), b"x").unwrap();
        }
        db.backup(&bk).unwrap();
        let n = std::fs::read_dir(&bk).unwrap().count();
        assert_eq!(n, 14);
        assert!(restore_if_missing(&dbp, &bk).is_none());
        assert_eq!(db.get_setting("k").as_deref(), Some("live"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
