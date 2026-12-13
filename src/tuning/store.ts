import { DEFAULT_RULES, type Rules } from "../core/rules";
import type { ScenarioDef } from "../scenarios/types";
import { asTree, checkValue, DEFAULT_DISPLAY, fromTree, tunableDefaults, type Tunables } from "./schema";
import { isTree, overlay, sanitize, type Tree } from "./tree";

// Tuned values persist in the browser as differences from the defaults, so a new default
// in the code still reaches every setting nobody changed.

export const STORAGE_KEY = "ai-playground:tuning:v1";

/** What's stored: the shared part (rules, display) and one part per scenario (party, ammo). */
export interface Tuning {
  /** Overrides of `{ rules, display }`. */
  readonly global: Tree;
  /** Overrides of each scenario's setup, by scenario id. */
  readonly scenarios: Readonly<Record<string, Tree>>;
}

export const NO_TUNING: Tuning = { global: {}, scenarios: {} };

/** The subset of `localStorage` used, so tests can pass a stand-in. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Reads the stored tuning. Unreadable data is reported and treated as no tuning. */
export function readTuning(store: KeyValueStore | null): { tuning: Tuning; problem: string | null } {
  let raw: string | null;
  try {
    raw = store?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return { tuning: NO_TUNING, problem: "browser storage is unavailable" };
  }
  if (raw === null) return { tuning: NO_TUNING, problem: null };
  try {
    const data: unknown = JSON.parse(raw);
    if (!isTree(data) || data["version"] !== 1) return { tuning: NO_TUNING, problem: "stored settings are from an unknown version" };
    const global = isTree(data["global"]) ? data["global"] : {};
    const scenarios = isTree(data["scenarios"]) ? data["scenarios"] : {};
    const perScenario: Record<string, Tree> = {};
    for (const [id, t] of Object.entries(scenarios)) if (isTree(t)) perScenario[id] = t;
    return { tuning: { global, scenarios: perScenario }, problem: null };
  } catch {
    return { tuning: NO_TUNING, problem: "stored settings aren't valid JSON" };
  }
}

/** Stores `tuning`, or clears the key when nothing is tuned. */
export function writeTuning(store: KeyValueStore | null, tuning: Tuning): void {
  const scenarios = Object.fromEntries(Object.entries(tuning.scenarios).filter(([, t]) => Object.keys(t).length > 0));
  try {
    if (Object.keys(tuning.global).length === 0 && Object.keys(scenarios).length === 0) store?.removeItem(STORAGE_KEY);
    else store?.setItem(STORAGE_KEY, JSON.stringify({ version: 1, global: tuning.global, scenarios }));
  } catch {
    // Storage full or blocked: the tuning still applies until the page reloads.
  }
}

/** The tuned values for one scenario, and what they were checked against. */
export interface Resolved {
  /** What the game uses. */
  readonly values: Tunables;
  /** What each value would be untuned (the party's defaults follow the tuned rules). */
  readonly defaults: Tunables;
  /** The valid overrides, as one tree `{ rules?, display?, scenario? }`. */
  readonly overrides: Tree;
  /** Stored overrides that were ignored, with the reason. */
  readonly dropped: readonly string[];
}

/** Applies `tuning` to scenario `def`, keeping only overrides that fit. */
export function resolve(def: ScenarioDef, tuning: Tuning): Resolved {
  const globalDefaults: Tree = { rules: asTree(DEFAULT_RULES), display: asTree(DEFAULT_DISPLAY) };
  const g = sanitize(globalDefaults, tuning.global, checkValue);
  const rules = overlay(asTree(DEFAULT_RULES), isTree(g.kept["rules"]) ? g.kept["rules"] : {}) as unknown as Rules;

  const defaults = tunableDefaults(def, rules);
  const scenarioRaw = tuning.scenarios[def.id] ?? {};
  // Check scenario values under their full path, so field rules apply ("scenario.party.*").
  const sc = sanitize(asTree(defaults), { scenario: scenarioRaw }, checkValue);

  const overrides: Tree = { ...g.kept, ...sc.kept };
  return {
    values: fromTree(overlay(asTree(defaults), overrides)),
    defaults,
    overrides,
    dropped: [...g.dropped, ...sc.dropped],
  };
}

/**
 * The stored tuning after replacing scenario `def`'s overrides (and the shared ones) with
 * `overrides`, a tree shaped like `Resolved.overrides`. Other scenarios keep theirs.
 */
export function withOverrides(tuning: Tuning, def: ScenarioDef, overrides: Tree): Tuning {
  const { scenario, ...global } = overrides;
  return {
    global,
    scenarios: { ...tuning.scenarios, [def.id]: isTree(scenario) ? scenario : {} },
  };
}
