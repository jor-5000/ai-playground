// The combat HUD: a banner saying whose turn it is; for each party unit its HP, AP, weapon
// and ammo, with a weapon switch and a Reload button; the End turn button; a notice when a
// fight is won; and the game-over screen. Plain DOM over the canvas; the combat parts are
// hidden while exploring.

import { weaponsOf } from "../core/attack";
import { canReload, isStanding, reloadCost, spareRounds } from "../core/combat";
import type { Place } from "../core/inventory";
import { unitById, type GameState, type Unit } from "../core/state";

export interface HudHandlers {
  onEndTurn: () => void;
  onSelect: (unitId: string) => void;
  onReload: (unitId: string) => void;
  onSwitchWeapon: (unitId: string) => void;
  /** Open the inventory with the item at `place` picked. */
  onOpenInventory: (place: Place) => void;
  onRestart: () => void;
}

export interface HudExtras {
  /** Party units switched to their melee fallback. */
  readonly melee: ReadonlySet<string>;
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
      const el = e.target as HTMLElement;
      const row = el.closest<HTMLElement>("[data-unit]");
      const id = row?.dataset.unit;
      if (!id) return;
      const slot = el.closest<HTMLElement>("[data-slot]");
      if (el.closest(".hud-reload")) handlers.onReload(id);
      else if (el.closest(".hud-weapon")) handlers.onSwitchWeapon(id);
      else if (slot) handlers.onOpenInventory({ type: "quick", unit: id, slot: Number(slot.dataset["slot"]) });
      handlers.onSelect(id);
    });
  }

  /** Screen height the combat panel covers at the bottom, in CSS px (0 when hidden). */
  coveredBottom(): number {
    return this.panel.hidden ? 0 : window.innerHeight - this.panel.getBoundingClientRect().top;
  }

  /** The active weapon (click or Q to switch), its magazine and spare ammo, and Reload. */
  private weaponLine(state: GameState, u: Unit, melee: boolean, yours: boolean): string {
    const { weapons } = state.rules;
    const gun = weapons[u.weapon];
    const fallback = weaponsOf(state.rules, u).find((w) => weapons[w].melee && w !== u.weapon);
    const active = melee && fallback ? weapons[fallback] : gun;
    const switchable = fallback !== undefined;
    const ammo = gun.ammo === null
      ? ""
      : `<span class="hud-ammo${u.loaded === 0 ? " empty" : ""}">${u.loaded}/${gun.magazine} · ${gun.ammo} ${spareRounds(state, u)}</span>`;
    const reload = gun.ammo === null
      ? ""
      : `<button class="hud-reload" type="button" ${yours && canReload(state, u) ? "" : "disabled"}
          title="Reload (R) · ${reloadCost(state, u)} AP${reloadCost(state, u) > state.rules.combat.reloadAp ? " (from the pool)" : ""}">Reload</button>`;
    return `<span class="hud-gear">
        <button class="hud-weapon" type="button" ${switchable ? "" : "disabled"}
          title="Switch weapon (Q)">${active.name}</button>
        ${ammo}${reload}
      </span>`;
  }

  /** The quick-use slots; clicking one opens the inventory on it. */
  private quickLine(state: GameState, u: Unit): string {
    const chips = u.quick.map((s, slot) => {
      const text = s ? `${state.rules.items[s.item].name}${s.count > 1 ? ` ×${s.count}` : ""}` : "—";
      return `<button type="button" data-slot="${slot}" class="${s ? "" : "empty"}" title="Quick slot ${slot + 1}: open the inventory">${text}</button>`;
    });
    return `<span class="hud-quick">${chips.join("")}</span>`;
  }

  update(state: GameState, selected: string | null, extras: HudExtras): void {
    const c = state.combat;
    const party = state.party.map((id) => unitById(state, id));
    // Rebuild only when something shown changed.
    const key = JSON.stringify([
      c, selected, extras.notice, extras.gameOver, [...extras.melee], state.pool,
      party.map((u) => [u?.hp, u?.condition, u?.loaded, u?.weapon, u?.quick]),
    ]);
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
        const out = !isStanding(u);
        const status = out
          ? `<span class="hud-down">Knocked out</span>`
          : `<span class="hud-ap">${ap}/${u.maxAp} AP</span>`;
        const yours = c.side === "party" && !state.outcome && !out;
        return `<div class="hud-unit${sel}${out ? " down" : ""}" data-unit="${u.id}">
          <span class="hud-name">${u.name}</span>
          <span class="hud-hp">${u.hp}/${u.maxHp} HP</span>
          ${status}
          ${this.weaponLine(state, u, extras.melee.has(u.id), yours)}
          ${this.quickLine(state, u)}
        </div>`;
      })
      .join("");
  }
}
