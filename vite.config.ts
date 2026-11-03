import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// AURA BREAK — Vite config. No remote sources; everything resolves locally.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  define: { "import.meta.env.VITE_MOBILE": '"0"' },
  resolve: {
    alias: [
      // The phone build uses the real plugins (vite.mobile.config.ts). The desktop build never reaches them.
      { find: /^@capacitor\/(core|app|local-notifications)$/, replacement: path.resolve(__dirname, "src/mobile/capacitor-stub.ts") },
      { find: "@", replacement: path.resolve(__dirname, "src") },
    ],
  },
  server: { port: 1420, strictPort: true },
  build: {
    target: "es2022",
    minify: "esbuild",
    sourcemap: false,
    assetsInlineLimit: 0, // the CSP allows fonts only from the app itself, never data: URLs
  },
});
