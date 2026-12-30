import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The page's state (js/desk.js) and the assistant's mount (site.js) stay outside the
// bundle, at fixed addresses, so the interface and the agent actions share one copy.
export default defineConfig({
  root: "web",
  base: "./",
  plugins: [react()],
  build: {
    outDir: "../.build/web",
    emptyOutDir: true,
    target: "es2023",
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      external: (id) => id.startsWith("@site/"),
      output: {
        entryFileNames: "app.js",
        chunkFileNames: "chunk-[name].js",
        assetFileNames: "[name][extname]",
        paths: (id) => (id.startsWith("@site/") ? `./${id.slice(6)}` : id),
      },
    },
  },
});
