import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";

// AURA BREAK on a phone. The same screens as the desktop app, with the desktop core replaced by src/mobile.
// Build with:  npm run build:mobile   (output: mobile/www, then the Android shell packs it into the app)
const src = path.resolve(__dirname, "src");
const shim = (f: string) => path.resolve(src, "mobile", f);
const cap = (p: string) => path.resolve(__dirname, "mobile", "node_modules", p);

export default defineConfig({
  base: "./",
  define: { "import.meta.env.VITE_MOBILE": '"1"' },
  plugins: [
    react(),
    {
      name: "phone-page",
      transformIndexHtml: (html) =>
        html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no" />'),
      // The same voice, cues and backgrounds as the desktop app ship inside the phone app.
      closeBundle() {
        const from = path.resolve(__dirname, "src-tauri", "assets");
        const to = path.resolve(__dirname, "mobile", "www", "audio");
        for (const dir of ["vo", "cues", "ambient", "sfx"]) {
          fs.mkdirSync(path.join(to, dir), { recursive: true });
          for (const f of fs.readdirSync(path.join(from, dir))) {
            if (/\.(ogg|wav)$/.test(f)) fs.copyFileSync(path.join(from, dir, f), path.join(to, dir, f));
          }
        }
      },
    },
  ],
  resolve: {
    alias: [
      { find: /^@tauri-apps\/api\/core$/, replacement: shim("tauri-core.ts") },
      { find: /^@tauri-apps\/api\/event$/, replacement: shim("tauri-event.ts") },
      { find: /^@tauri-apps\/api\/window$/, replacement: shim("tauri-window.ts") },
      { find: /^@capacitor\/core$/, replacement: cap("@capacitor/core") },
      { find: /^@capacitor\/local-notifications$/, replacement: cap("@capacitor/local-notifications") },
      { find: /^@capacitor\/app$/, replacement: cap("@capacitor/app") },
      { find: "@", replacement: src },
    ],
  },
  build: {
    outDir: "mobile/www",
    emptyOutDir: true,
    target: "es2020",
    minify: "esbuild",
    sourcemap: false,
    assetsInlineLimit: 0,
  },
});
