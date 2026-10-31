// Bundled-audio playback via rodio. Plays notification chimes, ambient
// loops, and pre-rendered voice-over WAVs. All files ship in /assets.
//
// rodio's OutputStream is !Send, so it cannot live in a global static.
// Instead a dedicated audio thread owns it and receives commands over a
// channel (the Sender IS Send + Sync, so that is what we expose globally).
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::OnceLock;

enum AudioCmd {
    OneShot(PathBuf),
    Ambient(Option<PathBuf>),
}

static TX: OnceLock<Option<Sender<AudioCmd>>> = OnceLock::new();

fn sender() -> Option<&'static Sender<AudioCmd>> {
    TX.get_or_init(|| {
        let (tx, rx) = mpsc::channel::<AudioCmd>();
        std::thread::spawn(move || audio_thread(rx));
        Some(tx)
    })
    .as_ref()
}

fn audio_thread(rx: Receiver<AudioCmd>) {
    use std::io::BufReader;
    let (_stream, handle) = match rodio::OutputStream::try_default() {
        Ok(s) => s,
        Err(e) => {
            log::warn!("no audio device: {e} — notifications fall back to visual-only");
            return;
        }
    };
    let mut ambient: Option<rodio::Sink> = None;

    for cmd in rx {
        match cmd {
            AudioCmd::OneShot(path) => {
                if let Ok(file) = std::fs::File::open(&path) {
                    if let Ok(decoder) = rodio::Decoder::new(BufReader::new(file)) {
                        if let Ok(sink) = rodio::Sink::try_new(&handle) {
                            sink.append(decoder);
                            sink.detach(); // plays out on rodio's mixer
                        }
                    }
                }
            }
            AudioCmd::Ambient(next) => {
                if let Some(old) = ambient.take() {
                    old.stop();
                }
                if let Some(path) = next {
                    if let Ok(file) = std::fs::File::open(&path) {
                        if let Ok(decoder) = rodio::Decoder::new(BufReader::new(file)) {
                            if let Ok(sink) = rodio::Sink::try_new(&handle) {
                                use rodio::Source;
                                sink.append(decoder.repeat_infinite());
                                sink.set_volume(0.4);
                                ambient = Some(sink);
                            }
                        }
                    }
                }
            }
        }
    }
}

/// Fire-and-forget a one-shot cue or voice-over file.
pub fn play_oneshot(path: &Path) {
    if let Some(tx) = sender() {
        let _ = tx.send(AudioCmd::OneShot(path.to_path_buf()));
    }
}

/// Start (or swap, or with `None` stop) the looping ambient track.
pub fn set_ambient(path: Option<&Path>) {
    if let Some(tx) = sender() {
        let _ = tx.send(AudioCmd::Ambient(path.map(|p| p.to_path_buf())));
    }
}

pub fn audio_available() -> bool {
    sender().is_some()
}
