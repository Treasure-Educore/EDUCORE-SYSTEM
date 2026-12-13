import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the browser talks to Vite (5173) and Vite forwards /api to Django (8000),
// so no CORS setup is needed. Override the target with VITE_BACKEND_URL if the backend runs elsewhere.
const backend = process.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": { target: backend, changeOrigin: true },
    },
  },
});