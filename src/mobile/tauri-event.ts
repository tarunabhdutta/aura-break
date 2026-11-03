// Stands in for @tauri-apps/api/event on the phone.
import { listen as on } from "./backend";

export type UnlistenFn = () => void;
export async function listen<T>(event: string, cb: (e: { payload: T }) => void): Promise<UnlistenFn> {
  return on(event, (payload) => cb({ payload: payload as T }));
}
