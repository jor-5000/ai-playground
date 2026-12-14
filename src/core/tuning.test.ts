import { describe, expect, it } from "vitest";
import { findScenario } from "../scenarios";
import { buildState, scenarioSetup, type ScenarioDef } from "../scenarios/types";
import { apply, type Action } from "./actions";
import { assessAttack } from "./attack";
import { apOf, spotted, startCombat } from "./combat";
import { DEFAULT_RULES as R, type Rules } from "./rules";
import { unitById, type GameState, type Unit } from "./state";

// The tunable numbers live in the state and change through the `setRules` action.

const UNITS: ScenarioDef["units"] = [
  { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human", weapon: "pistol" },
  { marker: "2", id: "second", name: "Second", faction: "party", kind: "human", weapon: "rifle" },
  { marker: "g", id: "gun", name: "Gunman", faction: "hostile", kind: "human", weapon: "pistol", reserve: 6 },
  { marker: "d", id: "dog", name: "Dog", faction: "hostile", kind: "dog" },
];

function def(layout: string[]): ScenarioDef {
  const used = layout.join("");
  return { id: "t", title: "t", layout, units: UNITS.filter((u) => used.includes(u.marker)), pool: { "ammo-9mm": 12 } };
}

const u = (s: GameState, id: string): Unit => unitById(s, id)!;
const setRules = (rules: Rules): Action => ({ type: "setRules", rules });
const tweak = (patch: (r: Rules) => Rules): Action => setRules(patch(R));

describe("rules in the state", () => {
  it("a scenario starts under the default rules unless given others", () => {
    expect(buildState(def(["1..g"])).rules).toEqual(R);
    const fast: Rules = { ...R, kinds: { ...R.kinds, dog: { ...R.kinds.dog, maxAp: 20 } } };
    const s = startCombat(buildState(def(["1..d"]), fast));
    expect(u(s, "dog").maxAp).toBe(20);
    expect(apOf(s, "dog")).toBe(20);
  });

  it("setRules takes effect from the next action: damage", () => {
    const s0 = startCombat(buildState(def(["1...g....."])));
    const s1 = apply(s0, tweak((r) => ({ ...r, weapons: { ...r.weapons, pistol: { ...r.weapons.pistol, damage: 7 } } })));
    expect(s1.events).toEqual([]);
    const s2 = apply(s1, { type: "attack", unitId: "lead", targetId: "gun", weapon: "pistol" });
    expect(u(s2, "gun").hp).toBe(R.kinds.human.maxHp - 7);
  });

  it("step costs come from the rules", () => {
    const s0 = startCombat(buildState(def(["1.........g"])));
    const far = { x: 8, y: 0 }; // 8 straight steps: 16 AP by default, more than a human has
    expect(apply(s0, { type: "move", unitId: "lead", to: far })).toBe(s0);
    const cheap = apply(s0, tweak((r) => ({ ...r, movement: { straightCost: 1, diagonalCost: 1 } })));
    const s1 = apply(cheap, { type: "move", unitId: "lead", to: far });
    expect(u(s1, "lead").pos).toEqual(far);
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - 8);
  });

  it("sight range comes from the rules", () => {
    const s = buildState(def(["1.....g"])); // 6 tiles apart
    expect(spotted(s)).toBe(true);
    expect(spotted({ ...s, rules: { ...R, combat: { ...R.combat, sightRange: 5 } } })).toBe(false);
  });

  it("the odds stay honest whatever the bands are set to", () => {
    // Bands set back to front: a hit must never read Long, nor a miss Clear.
    const loose: Rules = { ...R, combat: { ...R.combat, clearMargin: -5, longMargin: 5 } };
    const hit = buildState(def(["1.....g"]), loose); // distance 6: margin 0, hits
    const miss = buildState(def(["1......g"]), loose); // distance 7: margin -1, misses
    expect(assessAttack(hit, u(hit, "lead"), u(hit, "gun"))).toMatchObject({ hit: true, rating: "clear" });
    expect(assessAttack(miss, u(miss, "lead"), u(miss, "gun"))).toMatchObject({ hit: false, rating: "long" });
  });

  it("a game tuned mid-fight replays exactly, and survives JSON", () => {
    const start = buildState(findScenario("firefight")!);
    const log: Action[] = [
      { type: "travelTo", to: { x: 13, y: 8 } },
      ...Array.from({ length: 30 }, (): Action => ({ type: "advance" })),
      tweak((r) => ({ ...r, ai: { ...r.ai, exposureWeight: 0 }, combat: { ...r.combat, hitThreshold: 2 } })),
      { type: "endTurn" },
      ...Array.from({ length: 4 }, (): Action => ({ type: "enemyAct" })),
      setRules(R),
      { type: "endTurn" },
      ...Array.from({ length: 4 }, (): Action => ({ type: "enemyAct" })),
    ];
    const a = log.reduce(apply, start);
    const b = log.reduce(apply, start);
    expect(a.combat).not.toBeNull();
    expect(b).toEqual(a);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    // The change mattered: without it the fight goes differently.
    const untuned = log.filter((x) => x.type !== "setRules").reduce(apply, start);
    expect(untuned.units).not.toEqual(a.units);
  });
});

describe("scenario setup", () => {
  it("defaults to the scenario's own loadout and pool", () => {
    const setup = scenarioSetup(findScenario("firefight")!);
    expect(setup.party).toEqual({
      lead: { maxHp: 10, maxAp: 10, weapon: "pistol" },
      second: { maxHp: 10, maxAp: 10, weapon: "rifle" },
      third: { maxHp: 10, maxAp: 10, weapon: "pistol" },
    });
    expect(setup.pool).toEqual({ pistol: 0, rifle: 0, "ammo-9mm": 0, "ammo-rifle": 0, medkit: 1 });
  });

  it("sets each party member's HP, AP and weapon, and the pool", () => {
    const d = def(["12.g"]);
    const base = scenarioSetup(d);
    const s = startCombat(
      buildState(d, R, {
        party: { ...base.party, second: { maxHp: 15, maxAp: 12, weapon: "pistol" } },
        pool: { pistol: 0, rifle: 1, "ammo-9mm": 3, "ammo-rifle": 7, medkit: 0 },
      }),
    );
    expect(u(s, "second")).toMatchObject({ hp: 15, maxHp: 15, maxAp: 12, weapon: "pistol", loaded: 6 });
    expect(apOf(s, "second")).toBe(12);
    expect(u(s, "lead")).toMatchObject({ maxHp: 10, maxAp: 10 });
    expect(u(s, "gun")).toMatchObject({ maxHp: 10, maxAp: 10 }); // enemies go by kind
    expect(s.pool).toEqual([
      { item: "rifle", count: 1 },
      { item: "ammo-9mm", count: 3 },
      { item: "ammo-rifle", count: 7 },
    ]);
  });
});
