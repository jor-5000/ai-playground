import { describe, expect, it } from "vitest";
import { DEFAULT_RULES as R } from "../core/rules";
import { findScenario } from "../scenarios";
import { buildState } from "../scenarios/types";
import { checkValue, DEFAULT_DISPLAY } from "./schema";
import { readTuning, resolve, STORAGE_KEY, withOverrides, writeTuning, NO_TUNING, type KeyValueStore } from "./store";
import { countLeaves, difference, overlay, removeAt, sanitize, setAt, type Tree } from "./tree";

const firefight = findScenario("firefight")!;
const dogPack = findScenario("dog-pack")!;

function memory(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
}

describe("trees", () => {
  const base: Tree = { a: 1, b: { c: "x", d: true }, e: null };

  it("overlay and difference are inverses", () => {
    const changes: Tree = { b: { d: false } };
    const v = overlay(base, changes);
    expect(v).toEqual({ a: 1, b: { c: "x", d: false }, e: null });
    expect(difference(base, v)).toEqual(changes);
    expect(difference(base, base)).toEqual({});
  });

  it("overlay ignores paths the defaults don't have", () => {
    expect(overlay(base, { z: 3, b: { q: 1 } })).toEqual(base);
  });

  it("setAt and removeAt build and prune sparse trees", () => {
    const t = setAt(setAt({}, ["b", "c"], "y"), ["a"], 2);
    expect(t).toEqual({ b: { c: "y" }, a: 2 });
    expect(removeAt(t, ["b", "c"])).toEqual({ a: 2 });
    expect(countLeaves(t)).toBe(2);
  });

  it("sanitize keeps what fits and reports the rest", () => {
    const { kept, dropped } = sanitize(base, { a: "one", b: { c: "y", z: 1 }, e: "pick", q: 2 }, () => null);
    expect(kept).toEqual({ b: { c: "y" }, e: "pick" });
    expect(dropped).toEqual(["a: expected number", "b.z: unknown setting", "q: unknown setting"]);
  });
});

describe("field checks", () => {
  it("enforces whole numbers, ranges, choices and fixed fields", () => {
    expect(checkValue(["rules", "weapons", "pistol", "damage"], 5, 3)).toBeNull();
    expect(checkValue(["rules", "weapons", "pistol", "damage"], 2.5, 3)).toMatch(/whole/);
    expect(checkValue(["rules", "movement", "straightCost"], 0, 2)).toMatch(/minimum/);
    expect(checkValue(["rules", "ai", "gunmanRetreatAt"], 0.25, 0.4)).toBeNull();
    expect(checkValue(["rules", "kinds", "dog", "weapon"], "rifle", "bite")).toBeNull();
    expect(checkValue(["rules", "kinds", "dog", "weapon"], "laser", "bite")).toMatch(/one of/);
    expect(checkValue(["rules", "weapons", "pistol", "name"], "Gun", "Pistol")).toMatch(/can't/);
    expect(checkValue(["rules", "weapons", "pistol", "name"], "Pistol", "Pistol")).toBeNull();
  });
});

describe("resolving tuning for a scenario", () => {
  it("no tuning gives the defaults", () => {
    const r = resolve(firefight, NO_TUNING);
    expect(r.values.rules).toEqual(R);
    expect(r.values.display).toEqual(DEFAULT_DISPLAY);
    expect(r.overrides).toEqual({});
    expect(r.dropped).toEqual([]);
    expect(buildState(firefight, r.values.rules, r.values.scenario)).toEqual(buildState(firefight));
  });

  it("applies shared and per-scenario overrides, and drops what doesn't fit", () => {
    const r = resolve(firefight, {
      global: { rules: { weapons: { pistol: { damage: 5 } }, ai: { keepDistance: -1 } }, display: { walkMsPerTile: 120 } },
      scenarios: { firefight: { party: { second: { weapon: "pistol" }, ghost: { maxHp: 3 } }, pool: { medkit: 0 } } },
    });
    expect(r.values.rules.weapons.pistol.damage).toBe(5);
    expect(r.values.rules.ai.keepDistance).toBe(R.ai.keepDistance);
    expect(r.values.display.walkMsPerTile).toBe(120);
    expect(r.values.scenario.party["second"]?.weapon).toBe("pistol");
    expect(r.values.scenario.pool.medkit).toBe(0);
    expect(r.dropped).toEqual(["rules.ai.keepDistance: below the minimum 0", "scenario.party.ghost: unknown setting"]);
    // Another scenario shares the rules but not the party setup.
    const d = resolve(dogPack, withOverrides(NO_TUNING, firefight, r.overrides));
    expect(d.values.rules.weapons.pistol.damage).toBe(5);
    expect(d.overrides["scenario"]).toBeUndefined();
  });

  it("the party's defaults follow the tuned kind stats", () => {
    const r = resolve(firefight, { global: { rules: { kinds: { human: { maxHp: 14 } } } }, scenarios: {} });
    expect(r.defaults.scenario.party["lead"]?.maxHp).toBe(14);
    expect(r.values.scenario.party["lead"]?.maxHp).toBe(14);
    // An override that now equals the default is no longer an override.
    const same = resolve(firefight, {
      global: { rules: { kinds: { human: { maxHp: 14 } } } },
      scenarios: { firefight: { party: { lead: { maxHp: 14 } } } },
    });
    expect(same.overrides).toEqual({ rules: { kinds: { human: { maxHp: 14 } } } });
  });
});

describe("browser storage", () => {
  it("round-trips through storage, keeping other scenarios", () => {
    const store = memory();
    const t1 = withOverrides(NO_TUNING, firefight, { rules: { combat: { sightRange: 6 } }, scenario: { pool: { "ammo-9mm": 30 } } });
    const t2 = withOverrides(t1, dogPack, { rules: { combat: { sightRange: 7 } } });
    writeTuning(store, t2);
    const { tuning, problem } = readTuning(store);
    expect(problem).toBeNull();
    expect(tuning).toEqual({
      global: { rules: { combat: { sightRange: 7 } } },
      scenarios: { firefight: { pool: { "ammo-9mm": 30 } } },
    });
    expect(resolve(firefight, tuning).values.scenario.pool["ammo-9mm"]).toBe(30);
  });

  it("clears the key once nothing is tuned", () => {
    const store = memory({ [STORAGE_KEY]: "{}" });
    writeTuning(store, NO_TUNING);
    expect(store.data[STORAGE_KEY]).toBeUndefined();
  });

  it("survives junk", () => {
    expect(readTuning(memory({ [STORAGE_KEY]: "not json" })).problem).toMatch(/JSON/);
    expect(readTuning(memory({ [STORAGE_KEY]: '{"version":9}' })).problem).toMatch(/version/);
    expect(readTuning(memory()).tuning).toEqual(NO_TUNING);
    expect(readTuning(null).tuning).toEqual(NO_TUNING);
  });
});
