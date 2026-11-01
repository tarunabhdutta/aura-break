// Render Mode — detects a long-running export so wait time can be
// converted into a longer recovery session instead of a missed break.
use std::time::Duration;
use tauri::{AppHandle, Emitter};

// Whole program names, never fragments: "ame" alone would match GameBar.
const RENDER_PROCS: &[&str] = &[
    "adobe media encoder", "ffmpeg", "blender", "kdenlive", "melt",
    "resolve", "adobe premiere pro", "afterfx", "aerender",
];

fn is_render_process(name: &str) -> bool {
    let name = name.to_lowercase();
    let stem = name.strip_suffix(".exe").unwrap_or(&name);
    RENDER_PROCS.contains(&stem) || stem.starts_with("nuke")
}

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let mut sustained = 0u32;
        let mut announced = false;
        // Kept between samples: CPU use is measured from one reading to the next.
        let mut sys = sysinfo::System::new();
        loop {
            std::thread::sleep(Duration::from_secs(15));
            let busy = render_busy(&mut sys);
            if busy {
                sustained += 1;
            } else {
                sustained = 0;
                if announced {
                    announced = false;
                    let _ = app.emit("render://ended", ());
                }
            }
            // ~2 minutes of sustained render load before we trust it.
            if sustained >= 8 && !announced {
                announced = true;
                let _ = app.emit("render://detected", ());
                crate::notifier::offer_break(
                    &app,
                    crate::break_engine::BreakType::Long,
                    crate::content::find("breath.ujjayi"),
                    Some("say_render"),
                );
            }
        }
    });
}

/// A render is "busy" when a known encoder process runs AND the GPU
/// (or, as fallback, the CPU) is under sustained heavy load.
fn render_busy(sys: &mut sysinfo::System) -> bool {
    use sysinfo::ProcessesToUpdate;
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let cpu = cpu_load(sys);
    let proc_running = sys
        .processes()
        .values()
        .any(|p| is_render_process(&p.name().to_string_lossy()));
    proc_running && (gpu_load() > 0.80 || cpu > 0.85)
}

#[cfg(feature = "render-gpu")]
fn gpu_load() -> f64 {
    use nvml_wrapper::Nvml;
    (|| {
        let nvml = Nvml::init().ok()?;
        let dev = nvml.device_by_index(0).ok()?;
        let util = dev.utilization_rates().ok()?;
        Some(util.gpu as f64 / 100.0)
    })()
    .unwrap_or(0.0)
}

#[cfg(not(feature = "render-gpu"))]
fn gpu_load() -> f64 {
    0.0
}

fn cpu_load(sys: &mut sysinfo::System) -> f64 {
    sys.refresh_cpu_usage();
    let cpus = sys.cpus();
    if cpus.is_empty() {
        return 0.0;
    }
    cpus.iter().map(|c| c.cpu_usage() as f64).sum::<f64>() / cpus.len() as f64 / 100.0
}

#[cfg(test)]
mod tests {
    use super::is_render_process;

    #[test]
    fn only_real_render_programs_count() {
        for yes in ["ffmpeg.exe", "Blender.exe", "Adobe Media Encoder.exe", "AfterFX.exe", "Nuke14.0.exe", "Resolve.exe"] {
            assert!(is_render_process(yes), "{yes}");
        }
        for no in ["GameBar.exe", "GameBarFTServer.exe", "Frame.exe", "resolver.exe", "chrome.exe"] {
            assert!(!is_render_process(no), "{no}");
        }
    }
}
