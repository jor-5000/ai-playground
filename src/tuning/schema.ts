import { DEFAULT_RULES, ITEM_IDS, WEAPON_IDS, type Rules } from "../core/rules";
import { scenarioSetup, type ScenarioDef, type ScenarioSetup } from "../scenarios/types";
import type { Leaf, Path, Tree } from "./tree";

// What the tuning panel can change, and how each field is edited and checked.

/** Settings for how the game is shown, not how it plays. Not part of the game state. */
export interface Display {
  /** How long a unit takes to walk one tile, in milliseconds. */
  readonly walkMsPerTile: number;
}

export const DEFAULT_DISPLAY: Display = { walkMsPerTile: 200 };

/**
 * Everything tunable for one scenario: the rules (shared by every scenario), the display,
 * and this scenario's party stats and starting pool.
 */
export interface Tunables {
  readonly rules: Rules;
  readonly display: Display;
  readonly scenario: ScenarioSetup;
}

/** The untuned values for `def`, with the party's defaults taken from `rules`. */
export function tunableDefaults(def: ScenarioDef, rules: Rules = DEFAULT_RULES): Tunables {
  return { rules: DEFAULT_RULES, display: DEFAULT_DISPLAY, scenario: scenarioSetup(def, rules) };
}

/**
 * The tunables are plain JSON data. TypeScript interfaces don't satisfy an index signature,
 * so the conversion to the generic tree is a cast, in one place.
 */
export const asTree = (x: Tunables | Rules | Display | ScenarioSetup): Tree => x as unknown as Tree;
export const fromTree = (t: Tree): Tunables => t as unknown as Tunables;

export interface Field {
  readonly label: string;
  readonly kind: "int" | "number" | "bool" | "choice" | "fixed";
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly options?: readonly (string | null)[];
  /** Only takes effect when the scenario restarts (it's copied onto units at the start). */
  readonly restart?: boolean;
  readonly hint?: string;
}

const int = (label: string, min: number, max: number, extra: Partial<Field> = {}): Field => ({
  label, kind: "int", min, max, step: 1, ...extra,
});
const share = (label: string, hint: string): Field => ({ label, kind: "number", min: 0, max: 1, step: 0.05, hint });
const fixed = (label: string): Field => ({ label, kind: "fixed" });

/** Field definitions by path pattern; `*` matches any one key. First match wins. */
const FIELDS: readonly (readonly [string, Field])[] = [
  ["rules.movement.straightCost", int("Straight step (AP)", 1, 20)],
  ["rules.movement.diagonalCost", int("Diagonal step (AP)", 1, 30)],
  ["display.walkMsPerTile", int("Walking speed (ms per tile)", 40, 1000, { step: 10, hint: "On screen only; lower is faster." })],

  ["rules.combat.sightRange", int("Sight range (tiles)", 1, 40, { hint: "How far a unit spots another; starts fights." })],
  ["rules.combat.hitThreshold", int("Hit threshold", -20, 40, { hint: "Ranged hits when accuracy − distance − cover ≥ this." })],
  ["rules.combat.halfCover", int("Half cover penalty", 0, 40)],
  ["rules.combat.fullCover", int("Full cover penalty", 0, 40)],
  ["rules.combat.clearMargin", int("Clear shot from margin", -20, 20, { hint: "Odds bands: score − threshold." })],
  ["rules.combat.longMargin", int("Long shot up to margin", -20, 20)],
  ["rules.combat.reloadAp", int("Reload (AP)", 0, 30)],

  ["rules.weapons.*.name", fixed("Name")],
  ["rules.weapons.*.apCost", int("Attack (AP)", 1, 30)],
  ["rules.weapons.*.range", int("Range (tiles)", 1, 40)],
  ["rules.weapons.*.damage", int("Damage", 0, 50)],
  ["rules.weapons.*.melee", fixed("Melee")],
  ["rules.weapons.*.accuracy", int("Accuracy", -20, 60, { hint: "Ranged only." })],
  ["rules.weapons.*.ammo", fixed("Ammo")],
  ["rules.weapons.*.magazine", int("Magazine", 0, 50, { hint: "Weapons start full on restart." })],
  ["rules.weapons.*.subdues", { label: "Subdues humans", kind: "bool" }],

  ["rules.items.*.name", fixed("Name")],
  ["rules.items.*.kind", fixed("Kind")],
  ["rules.items.*.weapon", fixed("Weapon")],
  ["rules.items.*.ammo", fixed("Ammo")],
  ["rules.items.*.weight", int("Weight (g)", 0, 50000, { hint: "Per item; per round for ammo." })],
  ["rules.items.*.slotMax", int("Per quick slot", 0, 999, { hint: "0: can't go in a quick slot." })],
  ["rules.items.*.heal", int("Heals (HP)", 0, 99)],
  ["rules.items.*.apCost", int("Use (AP)", 0, 30, { hint: "Plus the pool cost when taken from the pool." })],
  ["rules.inventory.poolAp", int("Pool cost in combat (AP)", 0, 30, { hint: "Extra AP for anything taken from or put into the pool mid-fight." })],

  ["rules.kinds.*.maxHp", int("HP", 1, 99, { restart: true })],
  ["rules.kinds.*.maxAp", int("AP per round", 1, 60, { restart: true })],
  ["rules.kinds.*.weapon", { label: "Weapon", kind: "choice", options: WEAPON_IDS, restart: true }],
  ["rules.kinds.*.melee", fixed("Melee fallback")],

  ["rules.ai.gunmanRetreatAt", share("Gunman retreats at HP", "Share of max HP.")],
  ["rules.ai.cowardSurrenderAt", share("Coward surrenders at HP", "Share of max HP.")],
  ["rules.ai.keepDistance", int("Gunman keeps distance (tiles)", 0, 20)],
  ["rules.ai.exposureWeight", { label: "Gunman exposure weight", kind: "number", min: 0, max: 20, step: 0.5, hint: "Damage it trades to be shot at by one fewer." }],
  ["rules.ai.packScatterAt", share("Pack scatters at losses", "Share of the pack down or gone.")],

  ["scenario.party.*.maxHp", int("HP", 1, 99, { restart: true })],
  ["scenario.party.*.maxAp", int("AP per round", 1, 60, { restart: true })],
  ["scenario.party.*.weapon", { label: "Weapon", kind: "choice", options: WEAPON_IDS, restart: true }],
  ...ITEM_IDS.map((t): readonly [string, Field] => [`scenario.pool.${t}`, int(DEFAULT_RULES.items[t].name, 0, 999, { restart: true })]),
];

function matches(pattern: string, path: Path): boolean {
  const parts = pattern.split(".");
  return parts.length === path.length && parts.every((p, i) => p === "*" || p === path[i]);
}

/** How the field at `path` is edited. Anything not listed is shown but can't be changed. */
export function fieldFor(path: Path): Field {
  return FIELDS.find(([p]) => matches(p, path))?.[1] ?? fixed(path[path.length - 1] ?? "");
}

/** Null when `value` is acceptable for the field at `path`, else what's wrong with it. */
export function checkValue(path: Path, value: Leaf, fallback: Leaf): string | null {
  const f = fieldFor(path);
  switch (f.kind) {
    case "fixed":
      return value === fallback ? null : "can't be changed";
    case "bool":
      return typeof value === "boolean" ? null : "expected true or false";
    case "choice":
      return f.options?.includes(value as string | null) ? null : `expected one of ${f.options?.join(", ")}`;
    case "int":
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) return "expected a number";
      if (f.kind === "int" && !Number.isInteger(value)) return "expected a whole number";
      if (f.min !== undefined && value < f.min) return `below the minimum ${f.min}`;
      if (f.max !== undefined && value > f.max) return `above the maximum ${f.max}`;
      return null;
    }
  }
}
