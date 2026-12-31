// Builds the presentation in docs/ for GitHub Pages, from web/deck/.
//   npm run deck
import react from "@vitejs/plugin-react";
import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "docs", "deck");
mkdirSync(OUT, { recursive: true });
await build({
  configFile: false,
  root: join(ROOT, "web", "deck"),
  publicDir: false,
  plugins: [react()],
  logLevel: "warn",
  define: { "process.env.NODE_ENV": '"production"' },
  build: { outDir: OUT, emptyOutDir: false, target: "es2023", chunkSizeWarningLimit: 1500, assetsInlineLimit: 0, lib: { entry: "deck.jsx", formats: ["es"], fileName: () => "deck.js", cssFileName: "deck" }, rollupOptions: { external: [/\.woff2$/] } },
});
cpSync(join(ROOT, "web", "deck", "index.html"), join(ROOT, "docs", "index.html"));
for (const name of ["mona.woff2", "mona-ext.woff2", "MonaSans-OFL.txt"]) {
  cpSync(join(ROOT, "web", "public", "fonts", name), join(OUT, name));
}
console.log("Built docs/index.html");
