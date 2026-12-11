import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `npm run dev` serves the app on :5173 and forwards the API to the Node server on :3000.
const api = process.env.API_URL || "http://localhost:3000";
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": api, "/pay": api, "/phone": api } },
  build: { outDir: "dist", sourcemap: false },
});
