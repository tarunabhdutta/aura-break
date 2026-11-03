import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource/marcellus/400.css";
import "@fontsource-variable/manrope/index.css";
import "./styles.css";
import { MOBILE } from "./mobile/flag";

// On the phone the core runs inside the page, so it is started before the first screen.
if (MOBILE) {
  document.documentElement.dataset.mobile = "1";
  Promise.all([import("./mobile/backend"), import("./mobile/notify")]).then(([b, n]) => { b.startEngine(); n.setupNotifications(); });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
