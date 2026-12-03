import React from "react";
import { createRoot } from "react-dom/client";
import * as monaco from "monaco-editor";
import { loader } from "@monaco-editor/react";
// Inline workers (blob) so the editor works offline inside the packaged .exe
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker&inline";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker&inline";
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker&inline";
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker&inline";
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker&inline";
import App from "./App";
import "./styles.css";

(self as any).MonacoEnvironment = {
  getWorker(_: unknown, label: string) {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") return new cssWorker();
    if (label === "html" || label === "handlebars" || label === "razor") return new htmlWorker();
    if (label === "typescript" || label === "javascript") return new tsWorker();
    return new editorWorker();
  }
};
// Use the bundled Monaco instead of downloading it from a CDN
loader.config({ monaco });

// Carry over preferences saved while the app was called LocalGPT IDE
for (const key of Object.keys(localStorage)) {
  if (!key.startsWith("localgpt-")) continue;
  const next = "ryn-" + key.slice("localgpt-".length);
  if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(key)!);
}

createRoot(document.getElementById("root")!).render(<App/>);
