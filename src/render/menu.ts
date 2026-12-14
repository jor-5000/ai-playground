import type { ScenarioDef } from "../scenarios/types";

// The scenario menu shown when the page opens without a scenario. Each entry is a plain link
// to `?scenario=<id>`, so a scenario can also be bookmarked or shared.

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function showMenu(root: HTMLElement, scenarios: readonly ScenarioDef[], unknown: string | null): void {
  const items = scenarios
    .map((s) => `<a class="menu-item" href="?scenario=${encodeURIComponent(s.id)}">
        <span class="menu-title">${esc(s.title)}</span>
        <span class="menu-summary">${esc(s.summary ?? "")}</span>
      </a>`)
    .join("");
  root.innerHTML = `
    <div class="menu-box">
      <h1>Choose a scenario</h1>
      ${unknown !== null ? `<p class="menu-warn">No scenario called “${esc(unknown)}”.</p>` : ""}
      <nav>${items}</nav>
    </div>`;
  root.hidden = false;
  document.querySelector("#game")?.setAttribute("hidden", "");
  for (const id of ["#inventory-button", "#tune-button", "#scenarios-link"]) document.querySelector(id)?.setAttribute("hidden", "");
}
