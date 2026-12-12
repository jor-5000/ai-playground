import { samePos, type Pos } from "./grid";
import type { GridMap } from "./map";
import type { WeaponId } from "./rules";

export type Faction = "party" | "hostile";
export type UnitKind = "human" | "dog";

/** Enemy behaviour profiles (spec: Enemies). Only `pack` exists so far. */
export type Profile = "pack";

export interface Unit {
  readonly id: string;
  readonly name: string;
  readonly faction: Faction;
  readonly kind: UnitKind;
  readonly pos: Pos;
  readonly hp: number;
  readonly maxHp: number;
  readonly weapon: WeaponId;
  /** Knocked out at 0 HP: lies where it fell, can't act, can't be targeted. Party only. */
  readonly down: boolean;
  /** How a hostile behaves; null for the party. */
  readonly profile: Profile | null;
  /** Which pack a `pack` hostile belongs to (they scatter together). */
  readonly pack: string | null;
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

/** What just happened, for the UI to show (hits, misses, the end of a fight). */
export type CombatEvent =
  | {
      readonly type: "attack";
      readonly attacker: string;
      readonly target: string;
      /** Where the target stood (it may be gone afterwards). */
      readonly at: Pos;
      readonly hit: boolean;
      readonly damage: number;
      /** The target was knocked out or killed by this attack. */
      readonly down: boolean;
    }
  | { readonly type: "fled"; readonly unit: string; readonly at: Pos }
  | { readonly type: "victory" }
  | { readonly type: "defeat" };

/**
 * The whole game, as plain JSON-serialisable data. Change it only through
 * `apply` in ./actions.ts.
 */
export interface GameState {
  readonly scenarioId: string;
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
  /** Set when the whole party is knocked out: the game is over and nothing more happens. */
  readonly outcome: "defeat" | null;
  /** Events from the most recent action that produced any (a new array each time). */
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
