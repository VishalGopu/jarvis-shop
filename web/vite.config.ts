import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";

// shown at the bottom of the Owner > Shop tab, so you can tell which build a device is running (git hash when available, else the build date)
const version = (() => { try { return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return new Date().toISOString().slice(0, 10); } })();

// `npm run dev` serves the app on :5173 and forwards the API to the Node server on :3000.
const api = process.env.API_URL || "http://localhost:3000";
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { port: 5173, proxy: { "/api": api, "/pay": api, "/phone": api, "/review": api, "/track": api } },
  build: { outDir: "dist", sourcemap: false },
});
