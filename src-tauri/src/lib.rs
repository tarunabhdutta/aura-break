// AURA BREAK core library. Wires the Rust subsystems into the Tauri shell.
// OFFLINE-ONLY: no HTTP client crate is a dependency anywhere in this tree.

mod audio_player;
mod break_engine;
mod circadian;
mod content;
mod db;
mod idle_monitor;
mod input_dynamics;
mod ipc;
mod manifest_verify;
mod notifier;
mod render_detector;
mod scheduler;
mod strain_engine;
mod window_watcher;

use parking_lot::Mutex;
use tauri::Manager;
use std::sync::Arc;

/// Shared application state, guarded for cross-thread access.
pub struct AppState {
    pub db: Mutex<db::Db>,
    pub engine: Mutex<break_engine::BreakEngine>,
    pub strain: Mutex<strain_engine::StrainEngine>,
    pub input: Arc<input_dynamics::InputDynamics>,
}

pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    let data_dir = db::data_dir().expect("resolve %APPDATA%/AuraBreak");
    std::fs::create_dir_all(&data_dir).expect("create data dir");

    let database = db::Db::open(&data_dir.join("data.sqlite")).expect("open database");
    let input = Arc::new(input_dynamics::InputDynamics::new());

    let mut strain = strain_engine::StrainEngine::new();
    for (signal, value, samples) in database.load_baseline() {
        strain.restore_baseline(&signal, value, samples);
    }

    let state = AppState {
        db: Mutex::new(database),
        engine: Mutex::new(break_engine::BreakEngine::new()),
        strain: Mutex::new(strain),
        input: input.clone(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .manage(state)
        .setup(move |app| {
            let handle = app.handle().clone();

            // Integrity check — a bad asset is logged, and the app still runs.
            if let Err(e) = manifest_verify::verify_assets(&handle) {
                log::error!("asset integrity check failed: {e}");
            }

            audio_player::apply_levels(&handle);
            notifier::install_tray(&handle)?;

            // Tier 0/1 sensing hooks (no permission needed).
            input_dynamics::start(input.clone());
            idle_monitor::start(handle.clone());
            window_watcher::start(handle.clone());
            render_detector::start(handle.clone());

            // The 1 Hz engine tick drives the whole state machine.
            scheduler::start_tick(handle.clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ipc::get_engine_state,
            ipc::start_break_now,
            ipc::snooze_break,
            ipc::skip_break,
            ipc::complete_break,
            ipc::log_manual_break,
            ipc::log_hydration,
            ipc::log_meal,
            ipc::submit_energy,
            ipc::submit_mood,
            ipc::get_journey,
            ipc::get_dashboard,
            ipc::get_settings,
            ipc::update_setting,
            ipc::get_routine_anchors,
            ipc::update_routine_anchor,
            ipc::confirm_yoga_class,
            ipc::get_content_pack,
            ipc::start_session_audio,
            ipc::stop_session_audio,
            ipc::finish_session_audio,
            ipc::play_word,
            ipc::preview_ambient,
            ipc::set_valley_music,
            ipc::anchor_done,
            ipc::close_anchor,
            ipc::recalibrate_strain,
            ipc::export_data,
            ipc::pause_app,
            ipc::resume_app,
        ])
        .on_window_event(|window, event| match event {
            // Closing the main window hides to tray — the app keeps coaching.
            tauri::WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
                window.hide().ok();
                api.prevent_close();
            }
            // A break window closed any other way (Alt+F4) still ends its break.
            tauri::WindowEvent::Destroyed if window.label() == "break" => {
                ipc::break_window_gone(window.app_handle());
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running AURA BREAK");
}
