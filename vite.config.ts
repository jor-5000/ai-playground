import { defineConfig } from "vite";

// GitHub Pages serves the site from /ai-playground/, not the domain root.
export default defineConfig({
  base: "/ai-playground/",
});
