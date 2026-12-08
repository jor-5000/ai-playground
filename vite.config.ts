import { defineConfig } from "vite";

// Minimal Node typing; avoids a @types/node dependency for one env var.
declare const process: { env: Record<string, string | undefined> };

// Build label shown in the bottom-left corner: "Build 0042, 26-12-08, 14-05".
// The number is the GitHub Actions run number (deploys); local builds show "local".
// The time is when the build ran, in Central European time (CET, CEST in summer).
function buildLabel(): string {
  const run = process.env.GITHUB_RUN_NUMBER;
  const num = run ? run.padStart(4, "0") : "local";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "2-digit", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === t)?.value ?? "??";
  return `Build ${num}, ${get("year")}-${get("month")}-${get("day")}, ${get("hour")}-${get("minute")}`;
}

// GitHub Pages serves the site from /ai-playground/, not the domain root.
export default defineConfig({
  base: "/ai-playground/",
  define: {
    __BUILD_LABEL__: JSON.stringify(buildLabel()),
  },
});
