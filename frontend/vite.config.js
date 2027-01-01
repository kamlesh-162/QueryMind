import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vite dev server config.
// - react() compiles JSX
// - tailwindcss() enables Tailwind CSS utility classes
// - proxy forwards /api/* requests to FastAPI on port 8000 (no CORS issues)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
