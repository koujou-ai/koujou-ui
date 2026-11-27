import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The page is served by server/cli.js from dist/; in `npm run dev`, API calls go to a running board.
export default defineConfig({
  root: "web",
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { proxy: { "/data.json": "http://127.0.0.1:8787", "/api": "http://127.0.0.1:8787" } },
});
