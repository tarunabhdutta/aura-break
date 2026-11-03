// The desktop build never runs the phone code. This only lets the build find the phone's imports.
export const Capacitor = { isNativePlatform: () => false };
export const App = { addListener: () => undefined, exitApp: () => undefined };
export const LocalNotifications = {} as never;
