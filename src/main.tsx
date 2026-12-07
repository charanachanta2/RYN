import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Monaco is NOT imported here any more: it loads when the editor first appears (see EditorImpl.tsx).

// Carry over preferences saved while the app was called LocalGPT IDE
try {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith("localgpt-")) continue;
    const next = "ryn-" + key.slice("localgpt-".length);
    if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(key)!);
  }
} catch { /* storage unavailable */ }

createRoot(document.getElementById("root")!).render(<App/>);
