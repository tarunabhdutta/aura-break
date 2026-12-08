// Bundled-audio playback via rodio. Plays notification chimes, ambient
// loops, and pre-rendered voice-over files. All files ship in /assets.
//
// rodio's OutputStream is !Send, so it cannot live in a global static.
// Instead a dedicated audio thread owns it and receives commands over a
// channel (the Sender IS Send + Sync, so that is what we expose globally).
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Background sits this far under its set level while the voice speaks.
const DUCK: f32 = 0.35;
const FADE_STEP: f32 = 0.02;

enum AudioCmd {
    OneShot(PathBuf),
    /// A sound effect, at its own level.
    Sfx(PathBuf),
    Voice(Option<PathBuf>),
    Ambient(Option<PathBuf>),
    Levels { voice: f32, ambient: f32, sfx: f32 },
}

static TX: OnceLock<Sender<AudioCmd>> = OnceLock::new();
/// The dashboard wants the valley theme, and a break or a preview is not using the background.
static VALLEY: AtomicBool = AtomicBool::new(false);
static IN_USE: AtomicBool = AtomicBool::new(false);

fn sender() -> &'static Sender<AudioCmd> {
    TX.get_or_init(|| {
        let (tx, rx) = mpsc::channel::<AudioCmd>();
        std::thread::spawn(move || audio_thread(rx));
        tx
    })
}

fn open(path: &Path) -> Option<rodio::Decoder<std::io::BufReader<std::fs::File>>> {
    let file = std::fs::File::open(path).ok()?;
    match rodio::Decoder::new(std::io::BufReader::new(file)) {
        Ok(d) => Some(d),
        Err(e) => {
            log::warn!("cannot decode {}: {e}", path.display());
            None
        }
    }
}

/// The output the engine is playing through, and the device name it was opened for.
struct Out {
    _stream: rodio::OutputStream,
    handle: rodio::OutputStreamHandle,
    name: Option<String>,
}

fn default_name() -> Option<String> {
    use rodio::cpal::traits::{DeviceTrait, HostTrait};
    rodio::cpal::default_host().default_output_device()?.name().ok()
}

fn open_out() -> Option<Out> {
    let name = default_name();
    match rodio::OutputStream::try_default() {
        Ok((_stream, handle)) => {
            log::info!("audio: output opened ({})", name.as_deref().unwrap_or("unnamed device"));
            Some(Out { _stream, handle, name })
        }
        Err(e) => {
            log::warn!("no audio device: {e}; will keep trying");
            None
        }
    }
}

/// How long the engine may sit idle before the next sound reopens its output.
/// An output opened long ago can have lost its device (a USB interface re-plugged, headphones
/// swapped, Windows resetting the audio service) without the engine being told; reopening costs
/// a few milliseconds, so it is done before a sound that follows a quiet spell.
const IDLE_REOPEN: Duration = Duration::from_secs(12);
/// How often the default output device is compared with the one the stream was opened for.
const WATCH_EVERY: Duration = Duration::from_secs(2);

fn audio_thread(rx: Receiver<AudioCmd>) {
    use rodio::Source;
    use std::time::Instant;
    let mut out = open_out();
    // Test runs exercise every decode and sink, without sound from the speakers.
    let master: f32 = if std::env::var_os("AURABREAK_TEST_QUIET").is_some() { 0.0 } else { 1.0 };
    let (mut voice_level, mut ambient_level, mut sfx_level) = (1.0f32, 0.4f32, 0.7f32);
    let mut voice: Option<rodio::Sink> = None;
    let mut ambient: Option<rodio::Sink> = None;
    let mut ambient_path: Option<PathBuf> = None;
    let mut ambient_now = 0.0f32;
    let mut leaving: Vec<rodio::Sink> = Vec::new();
    let mut last_check = Instant::now();
    let mut last_play = Instant::now();

    loop {
        let cmd = rx.recv_timeout(Duration::from_millis(40));

        // Keep the output attached to a working device.
        let starts = matches!(
            cmd,
            Ok(AudioCmd::OneShot(_)) | Ok(AudioCmd::Sfx(_)) | Ok(AudioCmd::Voice(Some(_))) | Ok(AudioCmd::Ambient(Some(_)))
        );
        let mut reopen = false;
        match &out {
            None => reopen = last_check.elapsed() >= Duration::from_secs(1),
            Some(o) => {
                if last_check.elapsed() >= WATCH_EVERY {
                    last_check = Instant::now();
                    if default_name() != o.name {
                        log::info!("audio: default output changed, reopening");
                        reopen = true;
                    }
                }
                if starts && voice.is_none() && ambient.is_none() && last_play.elapsed() > IDLE_REOPEN {
                    reopen = true;
                }
            }
        }
        if reopen {
            last_check = Instant::now();
            voice = None;
            ambient = None;
            leaving.clear();
            drop(out.take()); // release the old device before taking the new one
            out = open_out();
            if let (Some(o), Some(path)) = (&out, ambient_path.clone()) {
                if let (Some(d), Ok(sink)) = (open(&path), rodio::Sink::try_new(&o.handle)) {
                    sink.set_volume(0.0);
                    sink.append(d.repeat_infinite());
                    ambient = Some(sink);
                    ambient_now = 0.0;
                }
            }
        }
        if starts {
            last_play = Instant::now();
        }

        match cmd {
            Ok(AudioCmd::OneShot(path)) => {
                if let (Some(o), Some(d)) = (&out, open(&path)) {
                    if let Ok(sink) = rodio::Sink::try_new(&o.handle) {
                        log::info!("audio: cue {}", path.display());
                        sink.set_volume(voice_level * master);
                        sink.append(d);
                        sink.detach(); // plays out on rodio's mixer
                    }
                }
            }
            Ok(AudioCmd::Sfx(path)) => {
                if let (Some(o), Some(d)) = (&out, open(&path)) {
                    if let Ok(sink) = rodio::Sink::try_new(&o.handle) {
                        sink.set_volume(sfx_level * master);
                        sink.append(d);
                        sink.detach();
                    }
                }
            }
            Ok(AudioCmd::Voice(next)) => {
                if let Some(old) = voice.take() {
                    old.stop();
                }
                if let (Some(path), Some(o)) = (next, &out) {
                    if let (Some(d), Ok(sink)) = (open(&path), rodio::Sink::try_new(&o.handle)) {
                        log::info!("audio: voice {}", path.display());
                        sink.set_volume(voice_level * master);
                        sink.append(d);
                        voice = Some(sink);
                    }
                }
            }
            Ok(AudioCmd::Ambient(next)) => {
                if let Some(old) = ambient.take() {
                    leaving.push(old);
                }
                ambient_path = next.clone();
                if let (Some(path), Some(o)) = (next, &out) {
                    if let (Some(d), Ok(sink)) = (open(&path), rodio::Sink::try_new(&o.handle)) {
                        log::info!("audio: ambient {}", path.display());
                        sink.set_volume(0.0);
                        sink.append(d.repeat_infinite());
                        ambient = Some(sink);
                        ambient_now = 0.0;
                    }
                }
            }
            Ok(AudioCmd::Levels { voice: v, ambient: a, sfx: s }) => {
                voice_level = v;
                sfx_level = s;
                ambient_level = a;
                if let Some(s) = &voice {
                    s.set_volume(v * master);
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }

        if voice.as_ref().is_some_and(|s| s.empty()) {
            voice = None;
        }
        // Ambient glides to its level, and dips under the voice.
        if let Some(sink) = &ambient {
            let target = ambient_level * if voice.is_some() { DUCK } else { 1.0 };
            ambient_now += (target - ambient_now).clamp(-FADE_STEP, FADE_STEP);
            sink.set_volume(ambient_now * master);
        }
        leaving.retain(|s| {
            let v = s.volume() - FADE_STEP;
            if v <= 0.0 {
                s.stop();
                false
            } else {
                s.set_volume(v);
                true
            }
        });
    }
}

fn assets(app: &AppHandle) -> Option<PathBuf> {
    app.path().resource_dir().ok().map(|d| d.join("assets"))
}

fn setting(app: &AppHandle, key: &str) -> Option<String> {
    app.state::<crate::AppState>().db.lock().get_setting(key)
}

/// Names reach this file from the front end; they can only ever be plain words.
fn safe(name: &str) -> bool {
    !name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// Fire-and-forget a short notification sound.
pub fn play_cue(app: &AppHandle, name: &str) {
    if let (true, Some(dir)) = (safe(name), assets(app)) {
        let _ = sender().send(AudioCmd::OneShot(dir.join("cues").join(format!("{name}.wav"))));
    }
}

/// A sound effect from assets/sfx: breath phases, taps, arrivals, lanterns. Off with `sfx_on`.
pub fn play_sfx(app: &AppHandle, name: &str) {
    if setting(app, "sfx_on").as_deref() == Some("off") {
        return;
    }
    if let (true, Some(dir)) = (safe(name), assets(app)) {
        let _ = sender().send(AudioCmd::Sfx(dir.join("sfx").join(format!("{name}.ogg"))));
    }
}

/// A short spoken word laid over whatever is playing (breath counting).
pub fn play_word(app: &AppHandle, name: &str) {
    if setting(app, "voice_on").as_deref() == Some("off") {
        return;
    }
    if let (true, Some(dir)) = (safe(name), assets(app)) {
        let _ = sender().send(AudioCmd::OneShot(dir.join("vo").join(format!("{name}.ogg"))));
    }
}

/// Speak one voice-over file, replacing any line still playing.
pub fn play_voice(app: &AppHandle, name: &str) {
    if setting(app, "voice_on").as_deref() == Some("off") {
        return;
    }
    if let (true, Some(dir)) = (safe(name), assets(app)) {
        let _ = sender().send(AudioCmd::Voice(Some(dir.join("vo").join(format!("{name}.ogg")))));
    }
}

pub fn stop_voice() {
    let _ = sender().send(AudioCmd::Voice(None));
}

/// Start (or swap, or with `None` stop) the looping ambient track.
pub fn set_ambient(app: &AppHandle, name: Option<&str>) {
    IN_USE.store(name.is_some(), Ordering::SeqCst);
    // With nothing else playing, the dashboard's valley theme comes back.
    let name = name.or(if VALLEY.load(Ordering::SeqCst) { Some("valley_theme") } else { None });
    let path = match (name, assets(app)) {
        (Some(n), Some(dir)) if safe(n) => Some(dir.join("ambient").join(format!("{n}.ogg"))),
        _ => None,
    };
    let _ = sender().send(AudioCmd::Ambient(path));
}

/// The dashboard asks for the valley theme while it is on screen. A break's own background wins.
pub fn set_valley(app: &AppHandle, on: bool) {
    VALLEY.store(on, Ordering::SeqCst);
    if IN_USE.load(Ordering::SeqCst) {
        return;
    }
    let path = match (on, assets(app)) {
        (true, Some(dir)) => Some(dir.join("ambient").join("valley_theme.ogg")),
        _ => None,
    };
    let _ = sender().send(AudioCmd::Ambient(path));
}

/// Push the saved volume levels to the audio thread.
pub fn apply_levels(app: &AppHandle) {
    let level = |key: &str, default: f32| {
        setting(app, key).and_then(|v| v.parse::<f32>().ok()).unwrap_or(default).clamp(0.0, 1.0)
    };
    let _ = sender().send(AudioCmd::Levels {
        voice: level("voice_volume", 1.0),
        ambient: level("ambient_volume", 0.4),
        sfx: level("sfx_volume", 0.7),
    });
}

#[cfg(test)]
mod tests {
    // Every shipped file must decode with the same decoder the app plays it through.
    #[test]
    fn every_shipped_audio_file_decodes() {
        use rodio::Source;
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("assets");
        let mut count = 0;
        for dir in ["vo", "cues", "ambient", "sfx"] {
            for entry in std::fs::read_dir(root.join(dir)).unwrap().flatten() {
                let path = entry.path();
                let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
                if ext != "ogg" && ext != "wav" {
                    continue;
                }
                let file = std::fs::File::open(&path).unwrap();
                let d = rodio::Decoder::new(std::io::BufReader::new(file))
                    .unwrap_or_else(|e| panic!("{}: {e}", path.display()));
                assert!(d.sample_rate() > 0, "{}", path.display());
                count += 1;
            }
        }
        assert!(count > 30, "only {count} audio files found");
    }

    // Every background the app chooses by itself must exist as a file.
    #[test]
    fn every_auto_background_exists() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("assets").join("ambient");
        for p in crate::content::PACK.iter() {
            let name = crate::content::auto_ambient(p);
            assert!(root.join(format!("{name}.ogg")).exists(), "{} needs {name}", p.id);
        }
        assert!(root.join("valley_theme.ogg").exists());
    }

    // Every sound effect the front end can ask for must exist (the manifest is written by build_sfx.py).
    #[test]
    fn every_sound_effect_exists() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let dir = root.join("assets").join("sfx");
        let manifest: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(root.join("../src/lib/sfx_manifest.json")).unwrap()).unwrap();
        for (kind, list) in manifest["breath"].as_object().unwrap() {
            for ms in list.as_array().unwrap() {
                let name = if kind == "pump" { "breath_pump".to_string() } else { format!("breath_{kind}_{ms}") };
                assert!(dir.join(format!("{name}.ogg")).exists(), "{name}");
            }
        }
        for n in manifest["ui"].as_array().unwrap() {
            assert!(dir.join(format!("{}.ogg", n.as_str().unwrap())).exists(), "{n}");
        }
    }

    // Every protocol must point at a voice file that really exists.
    #[test]
    fn the_water_card_has_its_spoken_line() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("assets");
        assert!(root.join("vo").join("say_water.ogg").exists());
    }

    #[test]
    fn every_protocol_has_its_voice_file() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("assets");
        for p in crate::content::PACK {
            assert!(root.join(p.vo_asset).exists(), "{} -> {}", p.id, p.vo_asset);
        }
    }
}
