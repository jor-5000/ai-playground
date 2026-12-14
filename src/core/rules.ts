// Numbers that stand in for parked design decisions (spec: Parked, "all numbers" and
// "hit and damage formula"). Every value here is a PLACEHOLDER until it is designed.

import type { UnitKind } from "./state";

export type WeaponId = "pistol" | "rifle" | "strike" | "bite";
export type AmmoType = "9mm" | "rifle";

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
  /** Firearms: what they load and how many rounds fit. Null and 0 for everything else. */
  readonly ammo: AmmoType | null;
  readonly magazine: number;
  /** Bringing a human to 0 HP with it subdues them instead of killing (spec: Enemies). */
  readonly subdues: boolean;
}

/** What an item is, by what it does. Weights are in grams, so the rules stay in whole numbers. */
interface ItemBase {
  readonly name: string;
  /** Grams per item (per round, for ammo). */
  readonly weight: number;
  /** How many fit in one quick-use slot; 0 for items that can't go in one. */
  readonly slotMax: number;
}

/** A firearm, equipped in the weapon slot. */
export interface WeaponItem extends ItemBase {
  readonly kind: "weapon";
  readonly weapon: WeaponId;
}

/** Rounds for firearms of one ammo type. */
export interface AmmoItem extends ItemBase {
  readonly kind: "ammo";
  readonly ammo: AmmoType;
}

/** Restores HP to a standing party member: the user or one next to them. */
export interface MedkitItem extends ItemBase {
  readonly kind: "medkit";
  readonly heal: number;
  /** AP to use one in combat (plus the pool cost when it comes from the pool). */
  readonly apCost: number;
}

export type ItemDef = WeaponItem | AmmoItem | MedkitItem;

/** Everything the party can carry (spec: Inventory), each with what kind of item it is. */
export interface ItemCatalogue {
  readonly pistol: WeaponItem;
  readonly rifle: WeaponItem;
  readonly "ammo-9mm": AmmoItem;
  readonly "ammo-rifle": AmmoItem;
  readonly medkit: MedkitItem;
}

export type ItemId = keyof ItemCatalogue;

/** What a kind of unit starts with, unless a scenario says otherwise. */
export interface KindStats {
  readonly maxHp: number;
  /** AP at the start of every round. */
  readonly maxAp: number;
  readonly weapon: WeaponId;
  /** The melee fallback every unit of this kind has besides its weapon, if any. */
  readonly melee: WeaponId | null;
}

/**
 * Every tunable number of the rules, as plain data. It lives in `GameState.rules`, so a
 * change made while playing (the `setRules` action) is part of the action log and replays
 * exactly. Code reads the numbers from the state, never from `DEFAULT_RULES` directly.
 */
export interface Rules {
  readonly movement: {
    /** AP for a straight step. */
    readonly straightCost: number;
    /** AP for a diagonal step. */
    readonly diagonalCost: number;
  };
  readonly combat: {
    /** How far (in tiles, straight-line) a unit can spot another. */
    readonly sightRange: number;
    /**
     * PLACEHOLDER hit rule (spec: attack resolution is a pure function of the situation,
     * its formula hidden from the player). Ranged: score = accuracy − distance − cover
     * penalty; the attack hits when score ≥ hitThreshold. Melee on an adjacent target hits.
     */
    readonly hitThreshold: number;
    readonly halfCover: number;
    readonly fullCover: number;
    /**
     * The odds indicator's bands, by margin = score − threshold. Honest as long as
     * clearMargin ≥ 0 > longMargin: "clear" always hits, "long" always misses.
     */
    readonly clearMargin: number;
    readonly longMargin: number;
    /** AP to reload a firearm (tops the magazine up from the reserve). */
    readonly reloadAp: number;
  };
  readonly weapons: Readonly<Record<WeaponId, Weapon>>;
  readonly items: ItemCatalogue;
  readonly inventory: {
    /**
     * Extra AP for anything taken from (or put into) the shared pool mid-combat: equipping
     * from it, reloading from it, using a medkit from it (spec: Inventory).
     */
    readonly poolAp: number;
  };
  readonly kinds: Readonly<Record<UnitKind, KindStats>>;
  readonly ai: {
    /** Gunman: retreats once HP is at or below this share of its maximum. */
    readonly gunmanRetreatAt: number;
    /** Coward: surrenders when a hit leaves it at or below this share of its maximum. */
    readonly cowardSurrenderAt: number;
    /** Gunman: how close (in tiles) it likes to stay to the party; nearer isn't better. */
    readonly keepDistance: number;
    /** Gunman: how much each party member that could hit a tile counts against standing there. */
    readonly exposureWeight: number;
    /** Pack: scatters once this share of the pack is down or gone. */
    readonly packScatterAt: number;
  };
}

/** The placeholder numbers. Every value here is a PLACEHOLDER until it is designed. */
export const DEFAULT_RULES: Rules = {
  // A diagonal costs 1.5x a straight step.
  movement: { straightCost: 2, diagonalCost: 3 },
  combat: { sightRange: 8, hitThreshold: 6, halfCover: 4, fullCover: 8, clearMargin: 3, longMargin: -3, reloadAp: 4 },
  weapons: {
    pistol: { name: "Pistol", apCost: 4, range: 8, damage: 3, melee: false, accuracy: 12, ammo: "9mm", magazine: 6, subdues: false },
    rifle: { name: "Rifle", apCost: 5, range: 12, damage: 4, melee: false, accuracy: 15, ammo: "rifle", magazine: 5, subdues: false },
    strike: { name: "Strike", apCost: 4, range: 1, damage: 3, melee: true, accuracy: 0, ammo: null, magazine: 0, subdues: true },
    bite: { name: "Bite", apCost: 4, range: 1, damage: 2, melee: true, accuracy: 0, ammo: null, magazine: 0, subdues: false },
  },
  items: {
    pistol: { kind: "weapon", name: "Pistol", weapon: "pistol", weight: 900, slotMax: 0 },
    rifle: { kind: "weapon", name: "Rifle", weapon: "rifle", weight: 4000, slotMax: 0 },
    "ammo-9mm": { kind: "ammo", name: "9mm rounds", ammo: "9mm", weight: 12, slotMax: 12 },
    "ammo-rifle": { kind: "ammo", name: "Rifle rounds", ammo: "rifle", weight: 25, slotMax: 10 },
    medkit: { kind: "medkit", name: "Medkit", heal: 5, apCost: 3, weight: 500, slotMax: 2 },
  },
  inventory: { poolAp: 5 },
  kinds: {
    human: { maxHp: 10, maxAp: 10, weapon: "pistol", melee: "strike" },
    // Faster than people, and three pistol hits to kill: with less of either, the party
    // shoots half the pack before it arrives and the rest scatter without a bite landing.
    dog: { maxHp: 8, maxAp: 14, weapon: "bite", melee: null },
  },
  ai: { gunmanRetreatAt: 0.4, cowardSurrenderAt: 0.5, keepDistance: 4, exposureWeight: 3, packScatterAt: 0.5 },
};

export const WEAPON_IDS: readonly WeaponId[] = ["pistol", "rifle", "strike", "bite"];
export const AMMO_TYPES: readonly AmmoType[] = ["9mm", "rifle"];
/** Every item, in the order the inventory lists them. */
export const ITEM_IDS: readonly ItemId[] = ["pistol", "rifle", "ammo-9mm", "ammo-rifle", "medkit"];
/** Quick-use slots per character (spec: 2 or 3; decided 2). */
export const QUICK_SLOTS = 2;
