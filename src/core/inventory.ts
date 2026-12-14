import { distance } from "./attack";
import { ITEM_IDS, type AmmoItem, type ItemId, type MedkitItem, type Rules, type WeaponId } from "./rules";
import { unitById, type GameState, type Stack, type Unit } from "./state";

// The party's inventory as data (spec: Inventory): one shared pool, plus each character's
// weapon and quick-use slots. Plain helpers only; the actions that move items are in
// ./items.ts.

/** Somewhere an item can be: the shared pool, or one of a party member's slots. */
export type Place =
  | { readonly type: "pool" }
  | { readonly type: "weapon"; readonly unit: string }
  | { readonly type: "quick"; readonly unit: string; readonly slot: number };

export const POOL: Place = { type: "pool" };

export function samePlace(a: Place, b: Place): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** How many of `item` the pool holds. */
export function poolCount(pool: readonly Stack[], item: ItemId): number {
  return pool.find((s) => s.item === item)?.count ?? 0;
}

/** The pool with `n` of `item` added (negative to take), kept in `ITEM_IDS` order, no empty stacks. */
export function addToPool(pool: readonly Stack[], item: ItemId, n: number): Stack[] {
  const counts = new Map(pool.map((s) => [s.item, s.count]));
  counts.set(item, (counts.get(item) ?? 0) + n);
  return ITEM_IDS.flatMap((id) => {
    const count = counts.get(id) ?? 0;
    return count > 0 ? [{ item: id, count }] : [];
  });
}

/** The item a weapon is carried as, or null for natural weapons (strike, bite). */
export function itemForWeapon(rules: Rules, weapon: WeaponId): ItemId | null {
  return ITEM_IDS.find((id) => {
    const d = rules.items[id];
    return d.kind === "weapon" && d.weapon === weapon;
  }) ?? null;
}

/** The ammo item for an ammo type, if any. */
export function ammoItem(rules: Rules, ammo: string | null): ItemId | null {
  if (ammo === null) return null;
  return ITEM_IDS.find((id) => {
    const d = rules.items[id];
    return d.kind === "ammo" && (d as AmmoItem).ammo === ammo;
  }) ?? null;
}

/** What a unit's weapon slot holds as an item: its firearm, or null when it fights bare-handed. */
export function equippedItem(rules: Rules, u: Unit): ItemId | null {
  return itemForWeapon(rules, u.weapon);
}

/** What stands at `place` right now, or null when it is empty (or doesn't exist). */
export function stackAt(state: GameState, place: Place): Stack | null {
  if (place.type === "pool") return null; // the pool holds many stacks: use poolCount
  const u = unitById(state, place.unit);
  if (!u || u.faction !== "party") return null;
  if (place.type === "weapon") {
    const item = equippedItem(state.rules, u);
    return item === null ? null : { item, count: 1 };
  }
  return u.quick[place.slot] ?? null;
}

/** How many of `item` are at `place`. */
export function countAt(state: GameState, place: Place, item: ItemId): number {
  if (place.type === "pool") return poolCount(state.pool, item);
  const s = stackAt(state, place);
  return s?.item === item ? s.count : 0;
}

/** Total grams the party carries: the pool, equipped weapons, quick slots and loaded rounds. */
export function carriedWeight(state: GameState): number {
  const { items } = state.rules;
  let g = state.pool.reduce((sum, s) => sum + items[s.item].weight * s.count, 0);
  for (const id of state.party) {
    const u = unitById(state, id);
    if (!u) continue;
    const gun = equippedItem(state.rules, u);
    if (gun !== null) {
      g += items[gun].weight;
      const rounds = ammoItem(state.rules, state.rules.weapons[u.weapon].ammo);
      if (rounds !== null) g += items[rounds].weight * u.loaded;
    }
    for (const s of u.quick) if (s) g += items[s.item].weight * s.count;
  }
  return g;
}

/**
 * Where a party member's next reload draws from: the first quick slot holding its ammo
 * (normal AP), else the pool (costs the pool AP in combat). Null when there are no rounds.
 */
export function ammoSource(state: GameState, u: Unit): { place: Place; rounds: number } | null {
  const item = ammoItem(state.rules, state.rules.weapons[u.weapon].ammo);
  if (item === null) return null;
  const slot = u.quick.findIndex((s) => s?.item === item && s.count > 0);
  if (slot >= 0) return { place: { type: "quick", unit: u.id, slot }, rounds: u.quick[slot]!.count };
  const inPool = poolCount(state.pool, item);
  return inPool > 0 ? { place: POOL, rounds: inPool } : null;
}

/** The quick slots of `u` with `slot` replaced. */
export function withSlot(u: Unit, slot: number, stack: Stack | null): (Stack | null)[] {
  return u.quick.map((s, i) => (i === slot ? (stack && stack.count > 0 ? stack : null) : s));
}

// ---------------------------------------------------------------------------------------
// Medkits

/** The medkit at `place`, if that's what is there. */
export function medkitAt(state: GameState, place: Place): { item: ItemId; def: MedkitItem } | null {
  const candidates = place.type === "pool" ? state.pool : [stackAt(state, place)];
  for (const s of candidates) {
    if (!s || s.count === 0) continue;
    const def = state.rules.items[s.item];
    if (def.kind === "medkit") return { item: s.item, def };
  }
  return null;
}

/**
 * AP for `user` to use the medkit at `from`: its use cost, plus the pool cost when it comes
 * from the pool. Free outside combat.
 */
export function medkitCost(state: GameState, from: Place): number {
  const m = medkitAt(state, from);
  if (!m || !state.combat) return 0;
  return m.def.apCost + (from.type === "pool" ? state.rules.inventory.poolAp : 0);
}

/**
 * Whether `user` can use the medkit at `from` on `target` now. In combat: in the party's
 * turn, from the pool or the user's own quick slot, on itself or someone next to it, with
 * the AP. Outside combat: from the pool or anyone's quick slot, on anyone. The target must
 * be a standing party member who is hurt (reviving the knocked out comes later).
 */
export function canHeal(state: GameState, user: Unit, target: Unit, from: Place): boolean {
  if (state.outcome || user.faction !== "party" || target.faction !== "party") return false;
  if (user.condition !== "standing" || target.condition !== "standing" || target.hp >= target.maxHp) return false;
  if (!medkitAt(state, from)) return false;
  if (from.type !== "pool" && !state.party.includes(from.unit)) return false;
  if (!state.combat) return true;
  if (state.combat.side !== "party") return false;
  if (from.type !== "pool" && from.unit !== user.id) return false;
  if (distance(user.pos, target.pos) > 1) return false;
  return (state.combat.ap[user.id] ?? 0) >= medkitCost(state, from);
}

/** The places `user` could take a medkit from: its own quick slots, then the pool. */
export function medkitPlaces(state: GameState, user: Unit): Place[] {
  const own: Place[] = user.quick.map((_, slot) => ({ type: "quick", unit: user.id, slot }));
  return [...own, POOL].filter((p) => medkitAt(state, p) !== null);
}

/** Whether `user` could heal anyone right now (for "can still act" in combat). */
export function canHealSomeone(state: GameState, user: Unit): boolean {
  const places = medkitPlaces(state, user);
  return state.units.some((t) => places.some((p) => canHeal(state, user, t, p)));
}
