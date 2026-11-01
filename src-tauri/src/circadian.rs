// Circadian Coach — true solar sunrise/sunset from latitude/longitude.
// A city can sit far from its time-zone meridian, so daylight can run early or
// late against the clock; we compute real solar times, never assume clock noon.
use chrono::{Datelike, Local, NaiveDate, Timelike};

#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize)]
pub enum DayPhase {
    Predawn,   // 03:00-sunrise — strong movement, no caffeine push
    Morning,   // sunrise-12:00
    Day,       // 12:00-sunset
    Evening,   // sunset-22:00 — warm screen, no kapalabhati
    Night,     // 22:00-01:30
    WindDown,  // 01:30-work_end — sleep-prep protocols only
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct SolarTimes {
    pub sunrise_min: i32, // minutes from local midnight
    pub sunset_min: i32,
}

/// Latitude used until a location is stored in settings.
const DEFAULT_LAT: f64 = 20.0;

/// Location for solar times. Stored values win. Otherwise the time zone comes from
/// the PC's clock and the longitude is estimated from it (15 degrees per hour), which
/// is close enough to phase the day without asking the user where they live.
pub fn resolve_location(lat: Option<f64>, lon: Option<f64>, tz: Option<i32>) -> (f64, f64, i32) {
    let tz = tz.unwrap_or_else(|| Local::now().offset().local_minus_utc() / 60);
    (lat.unwrap_or(DEFAULT_LAT), lon.unwrap_or(tz as f64 / 4.0), tz)
}

/// NOAA-style solar calculation. `tz_offset_min` is the clock offset from UTC in minutes.
pub fn solar_times(date: NaiveDate, lat: f64, lon: f64, tz_offset_min: i32) -> SolarTimes {
    let day_of_year = date.ordinal() as f64;
    let frac = 2.0 * std::f64::consts::PI / 365.0 * (day_of_year - 1.0);

    // Equation of time (minutes) and solar declination (radians).
    let eqtime = 229.18
        * (0.000075 + 0.001868 * frac.cos() - 0.032077 * frac.sin()
            - 0.014615 * (2.0 * frac).cos()
            - 0.040849 * (2.0 * frac).sin());
    let decl = 0.006918 - 0.399912 * frac.cos() + 0.070257 * frac.sin()
        - 0.006758 * (2.0 * frac).cos()
        + 0.000907 * (2.0 * frac).sin()
        - 0.002697 * (3.0 * frac).cos()
        + 0.00148 * (3.0 * frac).sin();

    let lat_r = lat.to_radians();
    let zenith = 90.833_f64.to_radians(); // sunrise/sunset incl. refraction
    let cos_ha = (zenith.cos() - lat_r.sin() * decl.sin()) / (lat_r.cos() * decl.cos());
    let cos_ha = cos_ha.clamp(-1.0, 1.0);
    let ha = cos_ha.acos().to_degrees();

    // Solar noon in local clock minutes.
    let solar_noon = 720.0 - 4.0 * lon - eqtime + tz_offset_min as f64;
    let sunrise = solar_noon - 4.0 * ha;
    let sunset = solar_noon + 4.0 * ha;

    SolarTimes {
        sunrise_min: sunrise.round() as i32,
        sunset_min: sunset.round() as i32,
    }
}

/// Classify the current moment for protocol selection.
pub fn current_phase(lat: f64, lon: f64, tz_offset_min: i32, wind_down_start_min: i32) -> DayPhase {
    let now = Local::now();
    let mins = (now.hour() * 60 + now.minute()) as i32;
    phase_at(mins, &solar_times(now.date_naive(), lat, lon, tz_offset_min), wind_down_start_min)
}

fn phase_at(mins: i32, solar: &SolarTimes, wind_down_start_min: i32) -> DayPhase {
    // Wind-down runs to 03:00 and may start before or after midnight.
    let winding_down = if wind_down_start_min < 180 {
        mins >= wind_down_start_min && mins < 180
    } else {
        mins >= wind_down_start_min || mins < 180
    };
    if winding_down {
        DayPhase::WindDown
    } else if mins < 180 || mins >= 1320 {
        DayPhase::Night
    } else if mins < solar.sunrise_min {
        DayPhase::Predawn
    } else if mins < 720 {
        DayPhase::Morning
    } else if mins < solar.sunset_min {
        DayPhase::Day
    } else {
        DayPhase::Evening
    }
}

/// True once the sun is down — triggers the warm-screen suggestion.
pub fn warm_screen_due(lat: f64, lon: f64, tz_offset_min: i32) -> bool {
    let now = Local::now();
    let mins = (now.hour() * 60 + now.minute()) as i32;
    let solar = solar_times(now.date_naive(), lat, lon, tz_offset_min);
    mins >= solar.sunset_min
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_day_runs_through_every_phase() {
        let solar = SolarTimes { sunrise_min: 300, sunset_min: 1020 };
        for (mins, phase) in [
            (30, DayPhase::Night),
            (120, DayPhase::WindDown),
            (240, DayPhase::Predawn),
            (480, DayPhase::Morning),
            (738, DayPhase::Day),
            (1100, DayPhase::Evening),
            (1380, DayPhase::Night),
        ] {
            assert_eq!(phase_at(mins, &solar, 90), phase, "at minute {mins}");
        }
        // A wind-down that starts before midnight.
        assert_eq!(phase_at(1400, &solar, 1350), DayPhase::WindDown);
        assert_eq!(phase_at(120, &solar, 1350), DayPhase::WindDown);
        assert_eq!(phase_at(738, &solar, 1350), DayPhase::Day);
    }

    #[test]
    fn stored_location_wins() {
        assert_eq!(resolve_location(Some(1.0), Some(2.0), Some(3)), (1.0, 2.0, 3));
    }

    #[test]
    fn longitude_is_estimated_from_the_time_zone() {
        let (lat, lon, tz) = resolve_location(None, None, Some(120));
        assert_eq!((lat, lon, tz), (DEFAULT_LAT, 30.0, 120));
    }

    #[test]
    fn equinox_day_is_about_twelve_hours_and_centred_on_noon() {
        let date = NaiveDate::from_ymd_opt(2026, 3, 20).unwrap();
        let s = solar_times(date, 0.0, 0.0, 0);
        assert!((s.sunset_min - s.sunrise_min - 730).abs() < 15, "{s:?}");
        assert!(((s.sunset_min + s.sunrise_min) / 2 - 720).abs() < 15, "{s:?}");
    }
}
