// AURA BREAK — Windows desktop wellness assistant.
// Prevents a console window on release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    aura_break_lib::run();
}
