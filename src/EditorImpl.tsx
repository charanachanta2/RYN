import React from "react";
import Editor from "@monaco-editor/react";
import "./monacoSetup";

// Thin wrapper so Monaco (and its setup) can be code-split and lazy-loaded.
export default function EditorImpl(props: React.ComponentProps<typeof Editor>) {
  return <Editor {...props} />;
}
