import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" is required so the packaged .exe can load assets from file://
export default defineConfig({
  base: "./",
  plugins: [react()],
  worker: { format: "iife" },
  build: {
    target: "chrome130",            // Electron 33 ships Chromium 130: no legacy transforms needed
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 9000,    // Monaco's own chunk is large by nature; it now loads lazily
    reportCompressedSize: false     // faster builds
  }
});
