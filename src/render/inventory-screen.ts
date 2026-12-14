// The inventory screen (spec: Inventory): the shared pool, and each party member's weapon and
// quick-use slots. Click an item to see what can be done with it; in combat only the selected
// unit's choices are offered, with their AP cost. Plain DOM over the canvas.

import type { Action } from "../core/actions";
import { carriedWeight, POOL, samePlace, stackAt, type Place } from "../core/inventory";
import { itemChoices, type ItemChoice } from "../core/items";
import type { ItemId } from "../core/rules";
import { unitById, type GameState } from "../core/state";

export interface InventoryHandlers {
  onAction(action: Action): void;
  onClose(): void;
}

/** Grams as kilograms with one decimal. */
export const kg = (g: number): string => `${(g / 1000).toFixed(1)} kg`;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class InventoryScreen {
  private picked: { place: Place; item: ItemId } | null = null;
  private last = "";
  private state: GameState | null = null;
  private actor: string | null = null;
  private choices: ItemChoice[] = [];

  constructor(
    private readonly root: HTMLElement,
    handlers: InventoryHandlers,
  ) {
    root.addEventListener("click", (e) => {
      const el = e.target as HTMLElement;
      if (el.closest(".inv-close")) {
        handlers.onClose();
        return;
      }
      const choice = el.closest<HTMLElement>("[data-choice]");
      if (choice) {
        const c = this.choices[Number(choice.dataset["choice"])];
        if (c?.ok) handlers.onAction(c.action);
        return;
      }
      const item = el.closest<HTMLElement>("[data-place]");
      if (item?.dataset["item"]) {
        const place = JSON.parse(item.dataset["place"]!) as Place;
        const id = item.dataset["item"] as ItemId;
        const same = this.picked && samePlace(this.picked.place, place) && this.picked.item === id;
        this.picked = same ? null : { place, item: id };
        this.last = "";
        if (this.state) this.update(this.state, this.actor);
      }
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens (picking the item at `place`, if any) or closes the screen. */
  show(open: boolean, place: Place | null = null): void {
    this.root.hidden = !open;
    if (open && place && this.state) {
      const s = stackAt(this.state, place);
      this.picked = s ? { place, item: s.item } : null;
    }
    if (!open) this.picked = null;
    this.last = "";
    if (open && this.state) this.update(this.state, this.actor);
  }

  /** Redraws when something shown changed. `actor` is the unit selected in combat. */
  update(state: GameState, actor: string | null): void {
    this.state = state;
    this.actor = actor;
    if (this.root.hidden) return;
    // Drop a pick whose item has gone.
    if (this.picked) {
      const { place, item } = this.picked;
      const there = place.type === "pool" ? state.pool.some((s) => s.item === item) : stackAt(state, place)?.item === item;
      if (!there) this.picked = null;
    }
    const party = state.party.map((id) => unitById(state, id));
    const key = JSON.stringify([
      state.pool, state.combat?.side, state.combat?.ap, actor, this.picked, state.outcome,
      party.map((u) => [u?.weapon, u?.loaded, u?.quick, u?.hp, u?.condition]),
    ]);
    if (key === this.last) return;
    this.last = key;
    this.choices = this.picked ? itemChoices(state, this.picked.place, this.picked.item, actor) : [];
    this.root.innerHTML = this.render(state, actor);
  }

  private itemButton(place: Place, item: ItemId | null, text: string, extra = ""): string {
    if (item === null) return `<span class="inv-item empty">${text}</span>`;
    const on = this.picked && samePlace(this.picked.place, place) && this.picked.item === item ? " picked" : "";
    return `<button type="button" class="inv-item${on}" data-place='${JSON.stringify(place)}' data-item="${item}">${text}${extra}</button>`;
  }

  private render(state: GameState, actor: string | null): string {
    const { items, weapons } = state.rules;
    const c = state.combat;
    const actorUnit = actor ? unitById(state, actor) : undefined;
    const head = c
      ? `<span class="inv-sub">${c.side === "party" && actorUnit ? `${esc(actorUnit.name)} acting · ${c.ap[actorUnit.id] ?? 0} AP` : "Enemy turn"} · the pool costs ${state.rules.inventory.poolAp} AP</span>`
      : "";
    const pool = state.pool.length === 0
      ? `<p class="inv-none">Empty</p>`
      : state.pool
          .map((s) => {
            const d = items[s.item];
            return this.itemButton(POOL, s.item, `${esc(d.name)}${s.count > 1 ? ` ×${s.count}` : ""}`, `<span class="inv-w">${kg(d.weight * s.count)}</span>`);
          })
          .join("");

    const members = state.party
      .map((id) => {
        const u = unitById(state, id);
        if (!u) return "";
        const w = weapons[u.weapon];
        const weaponPlace: Place = { type: "weapon", unit: id };
        const weaponItem = stackAt(state, weaponPlace)?.item ?? null;
        const weaponText = weaponItem
          ? `${esc(items[weaponItem].name)}${w.ammo ? ` <span class="inv-w">${u.loaded}/${w.magazine}</span>` : ""}`
          : `${esc(w.name)} (no weapon)`;
        const slots = u.quick
          .map((s, slot) => {
            const place: Place = { type: "quick", unit: id, slot };
            const text = s ? `${esc(items[s.item].name)}${s.count > 1 ? ` ×${s.count}` : ""}` : "empty";
            return `<div class="inv-slot"><span class="inv-label">Quick ${slot + 1}</span>${this.itemButton(place, s?.item ?? null, text)}</div>`;
          })
          .join("");
        const dim = c && id !== actor ? " dim" : "";
        return `<div class="inv-member${dim}">
          <div class="inv-name">${esc(u.name)} <span class="inv-hp">${u.hp}/${u.maxHp} HP</span></div>
          <div class="inv-slot"><span class="inv-label">Weapon</span>${this.itemButton(weaponPlace, weaponItem, weaponText)}</div>
          ${slots}
        </div>`;
      })
      .join("");

    return `
      <div class="inv-head">
        <strong>Inventory</strong><span class="inv-weight">${kg(carriedWeight(state))} carried</span>${head}
        <button type="button" class="inv-close" title="Close (I)">×</button>
      </div>
      <div class="inv-body">
        <div class="inv-pool"><div class="inv-title">Pool</div>${pool}</div>
        <div class="inv-members">${members}</div>
      </div>
      <div class="inv-choices">${this.renderChoices(state)}</div>`;
  }

  private renderChoices(state: GameState): string {
    if (!this.picked) return `<span class="inv-hint">Click an item to see what you can do with it.</span>`;
    const name = state.rules.items[this.picked.item].name;
    if (this.choices.length === 0) {
      const why = state.combat ? "Nothing you can do with it right now (in combat, only the acting unit's own slots)." : "Nothing to do with it.";
      return `<span class="inv-hint"><b>${esc(name)}</b>: ${why}</span>`;
    }
    const who = (id: string | null): string => esc(id === null ? "" : (unitById(state, id)?.name ?? id));
    const buttons = this.choices
      .map((ch, i) => {
        const swap = ch.swaps ? ` (swap ${esc(state.rules.items[ch.swaps].name)})` : "";
        const label = ch.verb === "equip" ? `Equip on ${who(ch.unit)}${swap}`
          : ch.verb === "quick" ? `${who(ch.unit)} · quick ${(ch.slot ?? 0) + 1}${swap}`
          : ch.verb === "pool" ? "To pool"
          : `Use on ${who(ch.unit)}`;
        const ap = state.combat ? ` <span class="inv-ap">${ch.ap} AP</span>` : "";
        return `<button type="button" data-choice="${i}" ${ch.ok ? "" : "disabled"}>${label}${ap}</button>`;
      })
      .join("");
    return `<span class="inv-hint"><b>${esc(name)}</b>:</span>${buttons}`;
  }
}
