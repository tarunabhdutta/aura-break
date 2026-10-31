// Render Mode — detects a long-running export so wait time can be
// converted into a longer recovery session instead of a missed break.
use std::time::Duration;
use tauri::{AppHandle, Emitter};

const RENDER_PROCS: &[&str] = &[
    "ame", "adobe media encoder", "ffmpeg", "blender", "kdenlive",
    "resolve", "premiere", "afterfx", "nuke",
];

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let mut sustained = 0u32;
        let mut announced = false;
        loop {
            std::thread::sleep(Duration::from_secs(15));
            let busy = render_busy();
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
            }
        }
    });
}

/// A render is "busy" when a known encoder process runs AND the GPU
/// (or, as fallback, the CPU) is under sustained heavy load.
fn render_busy() -> bool {
    use sysinfo::{ProcessesToUpdate, System};
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let proc_running = sys.processes().values().any(|p| {
        let name = p.name().to_string_lossy().to_lowercase();
        RENDER_PROCS.iter().any(|r| name.contains(r))
    });
    if !proc_running {
        return false;
    }
    gpu_load() > 0.80 || cpu_load(&mut sys) > 0.85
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
