import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" is required so the packaged .exe can load assets from file://
export default defineConfig({
  base: "./",
  plugins: [react()],
  worker: { format: "iife" },
  build: { chunkSizeWarningLimit: 8000 }
});
