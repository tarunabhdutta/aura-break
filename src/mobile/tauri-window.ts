// Stands in for @tauri-apps/api/window on the phone: there is one screen, and it is always showing.
export function getCurrentWindow() {
  return {
    label: "main",
    show: async () => {},
    hide: async () => {},
    close: async () => {},
    isVisible: async () => !document.hidden,
  };
}
