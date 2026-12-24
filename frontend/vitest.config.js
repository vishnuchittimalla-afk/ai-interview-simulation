import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Separate from your existing vite.config.js.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.js"],
    include: ["tests/**/*.test.{js,jsx}"],
    env: {
      VITE_API_BASE_URL: "http://localhost:3000",
    },
  },
});
