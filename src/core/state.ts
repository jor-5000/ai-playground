import { samePos, type Pos } from "./grid";
import type { GridMap } from "./map";
import type { ItemId, Rules, WeaponId } from "./rules";

export type Faction = "party" | "hostile";
export type UnitKind = "human" | "dog";

/**
 * Enemy behaviour profiles (spec: Enemies).
 * - `pack`: surrounds the weakest unit, scatters when half the pack is gone.
 * - `gunman`: uses cover, keeps distance, retreats when hurt.
 * - `coward`: a gunman that surrenders when hurt.
 */
export type Profile = "pack" | "gunman" | "coward";

/**
 * Whether a unit is in the fight. Party members at 0 HP are knocked out (`down`). Hostiles
 * at 0 HP are removed (killed), unless subdued by a melee hit; a coward can surrender.
 * Subdued and surrendered units stay on the map, out of the fight.
 */
export type Condition = "standing" | "down" | "subdued" | "surrendered";

export interface Unit {
  readonly id: string;
  readonly name: string;
  readonly faction: Faction;
  readonly kind: UnitKind;
  readonly pos: Pos;
  readonly hp: number;
  readonly maxHp: number;
  /** AP at the start of every round. */
  readonly maxAp: number;
  /** The unit's main weapon; humans also always have a melee fallback (rules.ts). */
  readonly weapon: WeaponId;
  /** Rounds in the weapon's magazine (0 for weapons without ammo). */
  readonly loaded: number;
  /** Spare rounds a hostile carries for reloading; null for the party, who use the inventory. */
  readonly reserve: number | null;
  /**
   * The party's quick-use slots (`QUICK_SLOTS` of them; empty for hostiles): items in them
   * cost normal AP in combat, unlike anything taken from the shared pool.
   */
  readonly quick: readonly (Stack | null)[];
  readonly condition: Condition;
  /** How a hostile behaves; null for the party. */
  readonly profile: Profile | null;
  /** Which pack a `pack` hostile belongs to (they scatter together). */
  readonly pack: string | null;
}

/** Some number of one item. */
export interface Stack {
  readonly item: ItemId;
  readonly count: number;
}

export type Side = "party" | "hostile";

/** Present only while a fight is on. */
export interface CombatState {
  /** Whose turn it is. Turns go by side: all party units, then all hostiles. */
  readonly side: Side;
  readonly round: number;
  /** Action points left this round, per unit id. */
  readonly ap: Readonly<Record<string, number>>;
  /** Hostile ids that have already acted this enemy turn. */
  readonly acted: readonly string[];
  /** Hostiles out of the fight (killed or fled), with their pack, for the scatter rule. */
  readonly gone: readonly { readonly id: string; readonly pack: string | null }[];
}

/** What a hit did to its target beyond the damage. */
export type AttackEffect = "knocked-out" | "killed" | "subdued" | "surrendered";

/** What just happened, for the UI to show (hits, misses, the end of a fight). */
export type CombatEvent =
  | {
      readonly type: "attack";
      readonly attacker: string;
      readonly target: string;
      readonly weapon: WeaponId;
      /** Where the target stood (it may be gone afterwards). */
      readonly at: Pos;
      readonly hit: boolean;
      readonly damage: number;
      readonly effect: AttackEffect | null;
    }
  | { readonly type: "reload"; readonly unit: string; readonly rounds: number }
  | { readonly type: "heal"; readonly unit: string; readonly target: string; readonly amount: number }
  | { readonly type: "fled"; readonly unit: string; readonly at: Pos }
  | { readonly type: "victory" }
  | { readonly type: "defeat" };

/**
 * The whole game, as plain JSON-serialisable data. Change it only through
 * `apply` in ./actions.ts.
 */
export interface GameState {
  readonly scenarioId: string;
  /** Every tunable number the rules read (rules.ts). Changed only by the `setRules` action. */
  readonly rules: Rules;
  readonly map: GridMap;
  readonly units: readonly Unit[];
  /** Party unit ids in marching order; the first is the leader. */
  readonly party: readonly string[];
  /** Where the party is walking to, or null when standing still. */
  readonly destination: Pos | null;
  /** The leader's remaining steps towards `destination`. */
  readonly route: readonly Pos[];
  /** The fight in progress, or null while exploring. */
  readonly combat: CombatState | null;
  /**
   * The party's shared inventory (spec: Inventory), one stack per item in `ITEM_IDS` order.
   * What characters have equipped (weapon, quick slots) is on the units.
   */
  readonly pool: readonly Stack[];
  /** Set when the whole party is knocked out: the game is over and nothing more happens. */
  readonly outcome: "defeat" | null;
  /** What the most recent action did; empty when it did nothing worth showing. */
  readonly events: readonly CombatEvent[];
}

export function unitById(state: GameState, id: string): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

export function unitAt(state: GameState, p: Pos): Unit | undefined {
  return state.units.find((u) => samePos(u.pos, p));
}

export function leader(state: GameState): Unit {
  const id = state.party[0];
  const u = id === undefined ? undefined : unitById(state, id);
  if (!u) throw new Error("party has no leader");
  return u;
}

/** True when a non-party unit stands on p (party members can pass through each other). */
export function blockedForParty(state: GameState, p: Pos): boolean {
  const u = unitAt(state, p);
  return u !== undefined && u.faction !== "party";
}
