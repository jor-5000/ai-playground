// Numbers that stand in for parked design decisions (spec: Parked, "all numbers" and
// "hit and damage formula"). Every value here is a PLACEHOLDER until it is designed.

import type { UnitKind } from "./state";

/** A human's AP at the start of every round. A straight step costs 2, a diagonal 3. */
export const MAX_AP = 10; // PLACEHOLDER

/** How far (in tiles, straight-line) a unit can spot another. */
export const SIGHT_RANGE = 8; // PLACEHOLDER

export type WeaponId = "pistol" | "bite";

export interface Weapon {
  readonly name: string;
  /** AP per attack. */
  readonly apCost: number;
  /** Reach in tiles (Chebyshev: diagonals count as 1). Melee weapons reach 1. */
  readonly range: number;
  readonly damage: number;
  /** Melee attacks need the target adjacent and ignore cover. */
  readonly melee: boolean;
  /** Ranged only: the hidden base of the hit score. */
  readonly accuracy: number;
}

export const WEAPONS: Readonly<Record<WeaponId, Weapon>> = {
  pistol: { name: "Pistol", apCost: 4, range: 8, damage: 3, melee: false, accuracy: 12 }, // PLACEHOLDER
  bite: { name: "Bite", apCost: 4, range: 1, damage: 2, melee: true, accuracy: 0 }, // PLACEHOLDER
};

/**
 * PLACEHOLDER hit rule (spec: attack resolution is a pure function of the situation, its
 * formula hidden from the player). Ranged: score = accuracy − distance − cover penalty; the
 * attack hits when score ≥ HIT_THRESHOLD. Melee against an adjacent target always hits.
 */
export const HIT_THRESHOLD = 6; // PLACEHOLDER
export const COVER_PENALTY = { none: 0, half: 4, full: 8 } as const; // PLACEHOLDER

/**
 * The odds indicator's bands, by margin = score − threshold. Honest by construction:
 * "clear" always hits, "long" always misses, "risky" spans the threshold.
 */
export const CLEAR_MARGIN = 3; // margin ≥ this: Clear shot. PLACEHOLDER
export const LONG_MARGIN = -3; // margin ≤ this: Long shot. PLACEHOLDER

/** Starting stats by kind, unless a scenario says otherwise. */
export const KIND_DEFAULTS: Readonly<
  Record<UnitKind, { readonly maxHp: number; readonly maxAp: number; readonly weapon: WeaponId }>
> = {
  human: { maxHp: 10, maxAp: MAX_AP, weapon: "pistol" }, // PLACEHOLDER
  // Faster than people, and three pistol hits to kill: with less of either, the party
  // shoots half the pack before it arrives and the rest scatter without a bite landing.
  dog: { maxHp: 8, maxAp: 14, weapon: "bite" }, // PLACEHOLDER
};
