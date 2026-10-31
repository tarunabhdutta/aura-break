// Offline TTS. Fixed break scripts are PRE-RENDERED to WAV at build time
// (zero latency, see content::Protocol.vo_asset). Piper is invoked live
// only for dynamic strings — e.g. personalized wind-down encouragement.
use std::path::PathBuf;
use std::process::Command;

/// Resolve the bundled Piper binary + voice model under /assets.
fn piper_paths(resource_dir: &PathBuf) -> (PathBuf, PathBuf) {
    (
        resource_dir.join("assets/tts/piper.exe"),
        resource_dir.join("assets/tts/voices/en_female.onnx"),
    )
}

/// Synthesize `text` to `out_wav`. Returns false if Piper is unavailable;
/// callers then fall back to on-screen text only. No network is touched.
pub fn synth(resource_dir: &PathBuf, text: &str, out_wav: &PathBuf) -> bool {
    let (piper, voice) = piper_paths(resource_dir);
    if !piper.exists() || !voice.exists() {
        log::warn!("Piper assets missing — TTS falls back to on-screen text");
        return false;
    }
    let result = Command::new(&piper)
        .arg("--model").arg(&voice)
        .arg("--output_file").arg(out_wav)
        .stdin(std::process::Stdio::piped())
        .spawn()
        .and_then(|mut child| {
            use std::io::Write;
            if let Some(stdin) = child.stdin.as_mut() {
                stdin.write_all(text.as_bytes())?;
            }
            child.wait()
        });
    matches!(result, Ok(status) if status.success())
}
