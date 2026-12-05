import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production builds are published under the repository path on GitHub Pages.
export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/snakish/" : "/",
  plugins: [react()]
}));
