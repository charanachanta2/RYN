// Loaded on demand (the first time an editor is shown) so the app window can appear
// before Monaco's multi-megabyte code has been downloaded and parsed.
import * as monaco from "monaco-editor";
import { loader } from "@monaco-editor/react";

// Language workers are created only when a file of that type is opened. They are inlined
// (blob) so the editor still works offline inside the packaged .exe.
(self as any).MonacoEnvironment = {
  getWorker(_: unknown, label: string) {
    if (label === "json") return import("monaco-editor/esm/vs/language/json/json.worker?worker&inline").then(m => new m.default());
    if (label === "css" || label === "scss" || label === "less") return import("monaco-editor/esm/vs/language/css/css.worker?worker&inline").then(m => new m.default());
    if (label === "html" || label === "handlebars" || label === "razor") return import("monaco-editor/esm/vs/language/html/html.worker?worker&inline").then(m => new m.default());
    if (label === "typescript" || label === "javascript") return import("monaco-editor/esm/vs/language/typescript/ts.worker?worker&inline").then(m => new m.default());
    return import("monaco-editor/esm/vs/editor/editor.worker?worker&inline").then(m => new m.default());
  }
};
// Use the bundled Monaco instead of downloading it from a CDN
loader.config({ monaco });

export default monaco;
