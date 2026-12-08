import { Suspense, lazy, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import Dashboard from "./screens/Dashboard";
import BreakScreen from "./screens/BreakScreen";
import Hud from "./screens/Hud";
import Onboarding from "./screens/Onboarding";
import Settings from "./screens/Settings";
import Library from "./screens/Library";
import LogBreak from "./screens/LogBreak";
import DemoSheet from "./screens/DemoSheet";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, on } from "./lib/ipc";
import { MOBILE } from "./mobile/flag";
import { installUiSounds } from "./lib/uiSounds";

installUiSounds();

// The phone build swaps these in; the desktop build never contains them.
const MobileDashboard = MOBILE ? lazy(() => import("./mobile/MobileDashboard")) : null;
const PromptSheet = MOBILE ? lazy(() => import("./mobile/PromptSheet")) : null;

// Lightweight hash router — Tauri opens windows at index.html#/route.
function useHashRoute() {
  const [hash, setHash] = useState(window.location.hash || "#/dashboard");
  useEffect(() => {
    const fn = () => setHash(window.location.hash || "#/dashboard");
    window.addEventListener("hashchange", fn);
    const un = on<string>("ui://navigate", (route) => {
      window.location.hash = `#/${route}`;
    });
    return () => {
      window.removeEventListener("hashchange", fn);
      un.then((u) => u());
    };
  }, []);
  return hash;
}

export default function App() {
  const hash = useHashRoute();
  const [path, query] = parseHash(hash);

  // First run: the main window starts hidden, so show it with the setup.
  useEffect(() => {
    if (getCurrentWindow().label !== "main") return;
    api.getSettings().then((s) => {
      if (s.onboarded !== "true") {
        window.location.hash = "#/onboarding";
        getCurrentWindow().show();
      }
    });
  }, []);

  // Honour "less motion", from Windows or from Settings.
  useEffect(() => {
    api.getSettings().then((s) => {
      const calm = s.motion === "calm" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.documentElement.dataset.motion = calm ? "calm" : "full";
    }).catch(() => {});
  }, []);

  const awake = useWindowAwake();
  if (!awake) return <div className="h-full bg-hud-bg" />;

  return (
    <MotionConfig reducedMotion="user">
      <Route path={path} query={query} />
      {PromptSheet && <Suspense fallback={null}><PromptSheet /></Suspense>}
    </MotionConfig>
  );
}

// The main window spends most of its life hidden in the tray, and a hidden webview keeps
// animating. So the world is only on the page while the window can be seen.
function useWindowAwake() {
  const win = getCurrentWindow();
  const [awake, setAwake] = useState(win.label !== "main");
  useEffect(() => {
    if (win.label !== "main") return;
    let alive = true;
    const check = () => win.isVisible().then((v) => { if (alive) setAwake(v); }).catch(() => {});
    check();
    const t = setInterval(check, 500);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return awake;
}

function Route({ path, query }: { path: string; query: URLSearchParams }) {
  if (path === "/break") return <BreakScreen key={`${query.get("p")}:${query.get("b")}`} query={query} />;
  if (path === "/hud") return <Hud query={query} />;
  if (path === "/onboarding") return <Onboarding />;
  if (path === "/settings") return <Settings />;
  if (path === "/library") return <Library query={query} />;
  if (path === "/log-break") return <LogBreak />;
  if (import.meta.env.DEV && path === "/demo-sheet") return <DemoSheet />;
  if (MobileDashboard) return <Suspense fallback={<div className="h-full bg-hud-bg" />}><MobileDashboard /></Suspense>;
  return <Dashboard />;
}

function parseHash(hash: string): [string, URLSearchParams] {
  const raw = hash.replace(/^#/, "");
  const [p, q] = raw.split("?");
  return [p || "/dashboard", new URLSearchParams(q || "")];
}
