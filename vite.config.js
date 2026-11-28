import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The page is served by server/cli.js from dist/; in `npm run dev`, API calls go to a running board
// (KOUJOU_BOARD_URL, default the always-running one).
const board = process.env.KOUJOU_BOARD_URL || "http://127.0.0.1:8787";

export default defineConfig({
  root: "web",
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { proxy: { "/data.json": board, "/api": board } },
});
