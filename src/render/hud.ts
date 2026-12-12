// The combat HUD: a banner saying whose turn it is, each party unit's HP and AP, the End
// turn button, a notice when a fight is won, and the game-over screen. Plain DOM over the
// canvas; the combat parts are hidden while exploring.

import { maxApOf } from "../core/combat";
import { unitById, type GameState } from "../core/state";

export interface HudHandlers {
  onEndTurn: () => void;
  onSelect: (unitId: string) => void;
  onRestart: () => void;
}

export interface HudExtras {
  /** A short message over the map ("Victory"), or null. */
  readonly notice: string | null;
  /** Show the game-over screen. */
  readonly gameOver: boolean;
}

export class Hud {
  private readonly banner: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly roster: HTMLElement;
  private readonly endTurn: HTMLButtonElement;
  private readonly notice: HTMLElement;
  private readonly gameOver: HTMLElement;
  private last = "";

  constructor(root: HTMLElement, handlers: HudHandlers) {
    root.innerHTML = `
      <div class="hud-banner"></div>
      <div class="hud-notice" hidden></div>
      <div class="hud-panel">
        <div class="hud-roster"></div>
        <button class="hud-end" type="button">End turn <kbd>Space</kbd></button>
      </div>
      <div class="hud-gameover" hidden>
        <div class="hud-gameover-box">
          <div class="hud-gameover-title">Game over</div>
          <div class="hud-gameover-text">Everyone is down.</div>
          <button class="hud-restart" type="button">Restart</button>
        </div>
      </div>`;
    this.banner = root.querySelector<HTMLElement>(".hud-banner")!;
    this.panel = root.querySelector<HTMLElement>(".hud-panel")!;
    this.roster = root.querySelector<HTMLElement>(".hud-roster")!;
    this.endTurn = root.querySelector<HTMLButtonElement>(".hud-end")!;
    this.notice = root.querySelector<HTMLElement>(".hud-notice")!;
    this.gameOver = root.querySelector<HTMLElement>(".hud-gameover")!;
    this.endTurn.addEventListener("click", () => handlers.onEndTurn());
    root.querySelector(".hud-restart")!.addEventListener("click", () => handlers.onRestart());
    this.roster.addEventListener("click", (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-unit]");
      if (row?.dataset.unit) handlers.onSelect(row.dataset.unit);
    });
  }

  update(state: GameState, selected: string | null, extras: HudExtras): void {
    const c = state.combat;
    const party = state.party.map((id) => unitById(state, id));
    // Rebuild only when something shown changed.
    const key = JSON.stringify([c, selected, extras, party.map((u) => [u?.hp, u?.down])]);
    if (key === this.last) return;
    this.last = key;

    this.notice.hidden = extras.notice === null;
    this.notice.textContent = extras.notice ?? "";
    this.gameOver.hidden = !extras.gameOver;

    const show = c !== null && !extras.gameOver;
    this.banner.hidden = !show;
    this.panel.hidden = !show;
    if (!c) return;

    const yours = c.side === "party" && !state.outcome;
    this.banner.textContent = yours ? `Round ${c.round} · Your turn` : `Round ${c.round} · Enemy turn`;
    this.banner.classList.toggle("enemy", !yours);
    this.endTurn.disabled = !yours;

    this.roster.innerHTML = party
      .map((u) => {
        if (!u) return "";
        const ap = c.ap[u.id] ?? 0;
        const sel = u.id === selected ? " selected" : "";
        const down = u.down ? " down" : "";
        const status = u.down
          ? `<span class="hud-down">Knocked out</span>`
          : `<span class="hud-ap">${ap}/${maxApOf(u)} AP</span>`;
        return `<div class="hud-unit${sel}${down}" data-unit="${u.id}">
          <span class="hud-name">${u.name}</span>
          <span class="hud-hp">${u.hp}/${u.maxHp} HP</span>
          ${status}
        </div>`;
      })
      .join("");
  }
}
