// One AURA BREAK per Windows session. With "start with Windows" on, the app is
// already running in the tray, so opening it again must show its window, not
// start a second engine. The second launch signals the first and exits.
// Portable and test runs (AURABREAK_PORTABLE_DATA set) are left alone.
use tauri::AppHandle;

#[cfg(windows)]
mod imp {
    use super::*;
    use windows::core::w;
    use windows::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE};
    use windows::Win32::System::Threading::{CreateEventW, CreateMutexW, SetEvent, WaitForSingleObject, INFINITE};

    pub fn claim() -> bool {
        if std::env::var_os("AURABREAK_PORTABLE_DATA").is_some() {
            return true;
        }
        unsafe {
            let Ok(_mutex) = CreateMutexW(None, true, w!("Local\\AuraBreakOneInstance")) else { return true };
            if GetLastError() == ERROR_ALREADY_EXISTS {
                if let Ok(ev) = CreateEventW(None, false, false, w!("Local\\AuraBreakShowWindow")) {
                    let _ = SetEvent(ev);
                }
                return false;
            }
            // The first instance keeps the mutex for as long as it lives.
            std::mem::forget(_mutex);
            true
        }
    }

    pub fn listen(app: AppHandle) {
        if std::env::var_os("AURABREAK_PORTABLE_DATA").is_some() {
            return;
        }
        let raw: isize = unsafe {
            match CreateEventW(None, false, false, w!("Local\\AuraBreakShowWindow")) {
                Ok(h) => h.0 as isize,
                Err(_) => return,
            }
        };
        std::thread::spawn(move || loop {
            let h = HANDLE(raw as *mut core::ffi::c_void);
            unsafe { WaitForSingleObject(h, INFINITE) };
            crate::notifier::show_main(&app, "dashboard");
        });
    }
}

#[cfg(windows)]
pub use imp::{claim, listen};

#[cfg(not(windows))]
pub fn claim() -> bool {
    true
}
#[cfg(not(windows))]
pub fn listen(_app: AppHandle) {}
