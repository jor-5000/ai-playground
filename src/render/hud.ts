// The combat HUD: a banner saying whose turn it is, each party unit's AP, and the
// End turn button. Plain DOM over the canvas; hidden while exploring.

import { MAX_AP } from "../core/rules";
import { unitById, type GameState } from "../core/state";

export interface HudHandlers {
  onEndTurn: () => void;
  onSelect: (unitId: string) => void;
}

export class Hud {
  private readonly banner: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly roster: HTMLElement;
  private readonly endTurn: HTMLButtonElement;
  private last = "";

  constructor(root: HTMLElement, handlers: HudHandlers) {
    root.innerHTML = `
      <div class="hud-banner"></div>
      <div class="hud-panel">
        <div class="hud-roster"></div>
        <button class="hud-end" type="button">End turn <kbd>Space</kbd></button>
      </div>`;
    this.banner = root.querySelector<HTMLElement>(".hud-banner")!;
    this.panel = root.querySelector<HTMLElement>(".hud-panel")!;
    this.roster = root.querySelector<HTMLElement>(".hud-roster")!;
    this.endTurn = root.querySelector<HTMLButtonElement>(".hud-end")!;
    this.endTurn.addEventListener("click", () => handlers.onEndTurn());
    this.roster.addEventListener("click", (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-unit]");
      if (row?.dataset.unit) handlers.onSelect(row.dataset.unit);
    });
  }

  update(state: GameState, selected: string | null): void {
    const c = state.combat;
    // Rebuild only when something shown changed.
    const key = JSON.stringify([c, selected]);
    if (key === this.last) return;
    this.last = key;

    const show = c !== null;
    this.banner.hidden = !show;
    this.panel.hidden = !show;
    if (!c) return;

    const yours = c.side === "party";
    this.banner.textContent = yours ? `Round ${c.round} · Your turn` : `Round ${c.round} · Enemy turn`;
    this.banner.classList.toggle("enemy", !yours);
    this.endTurn.disabled = !yours;

    this.roster.innerHTML = state.party
      .map((id) => {
        const u = unitById(state, id);
        if (!u) return "";
        const ap = c.ap[id] ?? 0;
        const sel = id === selected ? " selected" : "";
        return `<div class="hud-unit${sel}" data-unit="${id}">
          <span class="hud-name">${u.name}</span>
          <span class="hud-ap">${ap}/${MAX_AP} AP</span>
        </div>`;
      })
      .join("");
  }
}
