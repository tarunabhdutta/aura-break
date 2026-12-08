import { sfx } from "./sfx";

// Every control in the app sounds the same way, wired once here instead of in each screen.
//   A control with data-sfx plays that sound ("none" for silence).
//   A switch plays a rising pair when it turns on, a falling pair when it turns off.
//   Moving to another page whooshes; a plain tap is a soft glass tick.
let pendingTap: ReturnType<typeof setTimeout> | null = null;

export function installUiSounds() {
  if (typeof window === "undefined" || (window as { __auraSfx?: boolean }).__auraSfx) return;
  (window as { __auraSfx?: boolean }).__auraSfx = true;

  window.addEventListener("click", (ev) => {
    const el = (ev.target as Element | null)?.closest?.("button, a, [role=tab], [role=switch], [data-sfx]");
    if (!el || (el as HTMLButtonElement).disabled) return;
    const named = el.getAttribute("data-sfx");
    if (named === "none") return;
    if (named) return sfx(named);
    if (el.getAttribute("role") === "switch") return sfx(el.getAttribute("aria-checked") === "true" ? "ui_off" : "ui_on");
    // Wait a moment: if this tap changes the page, the whoosh plays instead.
    if (pendingTap) clearTimeout(pendingTap);
    pendingTap = setTimeout(() => { pendingTap = null; sfx("ui_tap"); }, 25);
  }, true);

  window.addEventListener("hashchange", () => {
    if (pendingTap) { clearTimeout(pendingTap); pendingTap = null; }
    // A break makes its own arrival sound.
    if (!window.location.hash.startsWith("#/break")) sfx("ui_nav", 250);
  });
}
