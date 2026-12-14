import { partyTurn, settle, spendAp, updateUnit } from "./combat";
import {
  addToPool,
  ammoItem,
  canHeal,
  countAt,
  equippedItem,
  medkitAt,
  medkitCost,
  samePlace,
  stackAt,
  withSlot,
  type Place,
} from "./inventory";
import type { Action } from "./actions";
import type { ItemId } from "./rules";
import { unitById, type CombatEvent, type GameState, type Unit } from "./state";

// The inventory actions (spec: Inventory): moving items between the shared pool and the
// characters' slots, and using a medkit.

/** The party member a slot belongs to, or null for the pool (or a slot of no party member). */
function owner(state: GameState, place: Place): Unit | null {
  if (place.type === "pool") return null;
  const u = unitById(state, place.unit);
  return u && u.faction === "party" ? u : null;
}

/** How many of `item` could go to `to` (Infinity for the pool), ignoring where they come from. */
function room(state: GameState, to: Place, item: ItemId): number {
  const def = state.rules.items[item];
  switch (to.type) {
    case "pool": return Infinity;
    case "weapon": return def.kind === "weapon" ? 1 : 0;
    case "quick": {
      const u = owner(state, to);
      if (!u || to.slot < 0 || to.slot >= u.quick.length || def.slotMax === 0) return 0;
      const there = u.quick[to.slot];
      // A different item in the slot is swapped out to the pool.
      return def.slotMax - (there?.item === item ? there.count : 0);
    }
  }
}

/**
 * What moving `item` from `from` to `to` costs and who pays, or null when it can't be done
 * now. Outside combat it's free and any party member's slots will do. In combat, only the
 * pool and the acting unit's own slots, and it costs the pool AP (spec: taking anything
 * from the pool mid-combat costs a lot of AP).
 */
export function moveCost(state: GameState, from: Place, to: Place): { payer: string | null; ap: number } | null {
  if (state.outcome || samePlace(from, to)) return null;
  for (const p of [from, to]) if (p.type !== "pool" && !owner(state, p)) return null;
  if (!state.combat) return { payer: null, ap: 0 };
  // In combat: exactly one side is the pool, the other the acting unit's slot.
  const slot = from.type === "pool" ? to : to.type === "pool" ? from : null;
  if (slot === null || slot.type === "pool") return null;
  const u = partyTurn(state, slot.unit);
  if (!u) return null;
  const ap = state.rules.inventory.poolAp;
  return (state.combat.ap[u.id] ?? 0) >= ap ? { payer: u.id, ap } : null;
}

/** How many of `item` a move would actually carry (0 when it can't be made). */
export function movable(state: GameState, item: ItemId, count: number, from: Place, to: Place): number {
  if (!moveCost(state, from, to)) return 0;
  return Math.max(0, Math.min(count, countAt(state, from, item), room(state, to, item)));
}

/** Takes `n` of `item` out of `from`. A firearm leaving the weapon slot is unloaded into the pool. */
function take(state: GameState, from: Place, item: ItemId, n: number): GameState {
  if (from.type === "pool") return { ...state, pool: addToPool(state.pool, item, -n) };
  const u = owner(state, from)!;
  if (from.type === "quick") {
    const s = u.quick[from.slot]!;
    return updateUnit(state, u.id, { quick: withSlot(u, from.slot, { item, count: s.count - n }) });
  }
  return unequip(state, u);
}

/** Empties `u`'s weapon slot: the unit falls back to its melee, loaded rounds go to the pool. */
function unequip(state: GameState, u: Unit): GameState {
  const rounds = ammoItem(state.rules, state.rules.weapons[u.weapon].ammo);
  let s = rounds !== null && u.loaded > 0 ? { ...state, pool: addToPool(state.pool, rounds, u.loaded) } : state;
  const bare = state.rules.kinds[u.kind].melee ?? state.rules.kinds[u.kind].weapon;
  s = updateUnit(s, u.id, { weapon: bare, loaded: 0 });
  return s;
}

/** Puts `n` of `item` into `to`. Whatever else was there goes to the pool. Firearms arrive unloaded. */
function put(state: GameState, to: Place, item: ItemId, n: number): GameState {
  if (to.type === "pool") return { ...state, pool: addToPool(state.pool, item, n) };
  let s = state;
  const there = stackAt(s, to);
  if (there && there.item !== item) {
    s = take(s, to, there.item, there.count);
    s = { ...s, pool: addToPool(s.pool, there.item, there.count) };
  }
  const u = owner(s, to)!;
  if (to.type === "quick") {
    const count = (u.quick[to.slot]?.item === item ? u.quick[to.slot]!.count : 0) + n;
    return updateUnit(s, u.id, { quick: withSlot(u, to.slot, { item, count }) });
  }
  const def = s.rules.items[item];
  if (def.kind !== "weapon") return s;
  return updateUnit(s, u.id, { weapon: def.weapon, loaded: 0 });
}

/**
 * Moves up to `count` of `item` from `from` to `to` (as many as are there and fit). Swapping
 * into an occupied slot sends what was there to the pool. Anything invalid is ignored.
 */
export function moveItem(state: GameState, item: ItemId, count: number, from: Place, to: Place): GameState {
  const cost = moveCost(state, from, to);
  const n = movable(state, item, count, from, to);
  if (!cost || n === 0) return state;
  // An item moved out of the weapon slot has to be the one equipped there.
  if (from.type === "weapon" && equippedItem(state.rules, owner(state, from)!) !== item) return state;
  let s = take(state, from, item, n);
  s = put(s, to, item, n);
  if (cost.payer !== null) s = spendAp(s, cost.payer, cost.ap);
  return s;
}

/** `userId` uses the medkit at `from` on `targetId`. Anything invalid is ignored. */
export function useMedkit(state: GameState, userId: string, from: Place, targetId: string): GameState {
  const user = unitById(state, userId);
  const target = unitById(state, targetId);
  const m = medkitAt(state, from);
  if (!user || !target || !m || !canHeal(state, user, target, from)) return state;
  const amount = Math.min(m.def.heal, target.maxHp - target.hp);
  let s = take(state, from, m.item, 1);
  s = updateUnit(s, target.id, { hp: target.hp + amount });
  if (state.combat) s = spendAp(s, user.id, medkitCost(state, from));
  const events: CombatEvent[] = [{ type: "heal", unit: user.id, target: target.id, amount }];
  return settle(s, events);
}

// ---------------------------------------------------------------------------------------
// What the player could do with an item (for the inventory screen)

/** One thing the player could do with an item where it is now. */
export interface ItemChoice {
  /** `equip`: into a weapon slot; `quick`: into a quick slot; `pool`: back to the pool; `use`: a medkit. */
  readonly verb: "equip" | "quick" | "pool" | "use";
  /** The party member it goes to or is used on; null for the pool. */
  readonly unit: string | null;
  /** The quick slot, for `quick`. */
  readonly slot: number | null;
  /** What's in the way and would go to the pool. */
  readonly swaps: ItemId | null;
  /** AP it costs (0 outside combat). */
  readonly ap: number;
  /** Whether it can be done now; false when only the AP is short. */
  readonly ok: boolean;
  readonly action: Action;
}

/** `state` with `unitId` given plenty of AP, to tell "can't afford it" from "can't do it". */
function withPlentyOfAp(state: GameState, unitId: string | null): GameState {
  if (!state.combat || unitId === null) return state;
  return { ...state, combat: { ...state.combat, ap: { ...state.combat.ap, [unitId]: 1e6 } } };
}

/**
 * Everything that could be done with the `item` at `from`: outside combat by anyone, in
 * combat by `actor` (the selected unit) only. Includes moves only short of AP (`ok` false).
 */
export function itemChoices(state: GameState, from: Place, item: ItemId, actor: string | null): ItemChoice[] {
  const c = state.combat;
  if (state.outcome || (c && (c.side !== "party" || actor === null))) return [];
  const slotOwner = from.type === "pool" ? null : from.unit;
  if (c && slotOwner !== null && slotOwner !== actor) return []; // not yours to touch mid-fight
  const members = c ? [actor!] : state.party.filter((id) => unitById(state, id)?.condition === "standing");
  const rich = withPlentyOfAp(state, actor);
  const def = state.rules.items[item];
  const out: ItemChoice[] = [];

  const offer = (verb: ItemChoice["verb"], to: Place): void => {
    if (movable(rich, item, Infinity, from, to) === 0) return;
    const there = to.type === "pool" ? null : stackAt(state, to);
    if (to.type === "weapon" && there?.item === item) return; // a pistol for a pistol changes nothing
    out.push({
      verb,
      unit: to.type === "pool" ? null : to.unit,
      slot: to.type === "quick" ? to.slot : null,
      swaps: there && there.item !== item ? there.item : null,
      ap: moveCost(rich, from, to)?.ap ?? 0,
      ok: movable(state, item, Infinity, from, to) > 0,
      // A finite count: actions are logged as JSON.
      action: { type: "moveItem", item, count: countAt(state, from, item), from, to },
    });
  };

  if (from.type !== "pool") offer("pool", { type: "pool" });
  for (const m of members) {
    const u = unitById(state, m);
    if (!u) continue;
    if (def.kind === "weapon" && !(from.type === "weapon" && from.unit === m)) offer("equip", { type: "weapon", unit: m });
    if (def.slotMax > 0) u.quick.forEach((_, slot) => offer("quick", { type: "quick", unit: m, slot }));
  }
  if (def.kind === "medkit") {
    for (const t of state.party) {
      const target = unitById(state, t);
      const user = unitById(state, c ? actor! : t);
      if (!target || !user || !canHeal(rich, user, target, from)) continue;
      out.push({
        verb: "use", unit: t, slot: null, swaps: null,
        ap: medkitCost(state, from),
        ok: canHeal(state, user, target, from),
        action: { type: "useMedkit", unitId: user.id, from, targetId: t },
      });
    }
  }
  return out;
}
