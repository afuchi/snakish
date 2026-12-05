import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves this project from /snakish/, not the domain root.
export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/snakish/" : "/",
  plugins: [react()]
});
