import { describe, expect, it } from "vitest";
import { buildState, type ScenarioDef } from "../scenarios/types";
import { apply, type Action } from "./actions";
import { DEFAULT_SCENARIO } from "../scenarios";
import { apOf, canAct, canAttack, combatOptions, nextEnemyMove, spotted, startCombat } from "./combat";
import { hasLineOfSight, lineTiles } from "./los";
import { DEFAULT_RULES as R, type WeaponId } from "./rules";
import { unitById, type GameState } from "./state";

const PARTY: ScenarioDef["units"] = [
  { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human" },
  { marker: "2", id: "comp", name: "Comp", faction: "party", kind: "human" },
];
const DOGS: ScenarioDef["units"] = [
  { marker: "a", id: "dog-a", name: "Dog", faction: "hostile", kind: "dog" },
  { marker: "b", id: "dog-b", name: "Dog", faction: "hostile", kind: "dog" },
];

function build(layout: string[]): GameState {
  const used = layout.join("");
  return buildState({
    id: "test",
    title: "test",
    layout,
    units: [...PARTY, ...DOGS].filter((u) => used.includes(u.marker)),
  });
}

const run = (s: GameState, actions: Action[]): GameState => actions.reduce(apply, s);
const pos = (s: GameState, id: string) => unitById(s, id)!.pos;

/** A fight already under way: walk one step so the dog spots the party. */
function inCombat(layout: string[], to: { x: number; y: number }): GameState {
  const s = run(build(layout), [{ type: "travelTo", to }, { type: "advance" }]);
  expect(s.combat).not.toBeNull();
  return s;
}

describe("line of sight", () => {
  it("traces the same tiles in both directions", () => {
    const a = { x: 0, y: 0 }, b = { x: 5, y: 2 };
    expect(lineTiles(b, a)).toEqual([...lineTiles(a, b)].reverse());
  });

  it("is blocked by walls but not by low obstacles", () => {
    const s = build(["1.#.a", "....."]);
    expect(hasLineOfSight(s.map, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
    const t = build(["1.=.a", "....."]);
    expect(hasLineOfSight(t.map, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(true);
  });
});

describe("starting combat", () => {
  it("starts when a dog sees the party after a step, stopping the walk", () => {
    const s0 = build([
      "#############",
      "#12...#.....#",
      "#.....#.....#",
      "#.....#.....#",
      "#.........a.#",
      "#############",
    ]);
    expect(spotted(s0)).toBe(false); // the wall hides the party at first
    let s = apply(s0, { type: "travelTo", to: { x: 5, y: 4 } });
    for (let i = 0; i < 10 && !s.combat; i++) s = apply(s, { type: "advance" });
    expect(s.combat).toMatchObject({ side: "party", round: 1, acted: [] });
    expect(s.destination).toBeNull();
    expect(s.route).toEqual([]);
    expect(apOf(s, "lead")).toBe(R.kinds.human.maxAp);
    // Exploring actions do nothing during a fight.
    expect(apply(s, { type: "travelTo", to: { x: 1, y: 1 } })).toBe(s);
    expect(apply(s, { type: "advance" })).toBe(s);
  });

  it("doesn't start when the dog is out of sight range", () => {
    const s = run(build(["21..........................a"]), [{ type: "travelTo", to: { x: 3, y: 0 } }, { type: "advance" }]);
    expect(s.combat).toBeNull();
  });
});

describe("moving in combat", () => {
  const layout = [
    "...........",
    ".21......a.",
    "...........",
  ];

  it("spends AP: 2 per straight step, 3 per diagonal", () => {
    const s0 = inCombat(layout, { x: 3, y: 1 });
    const from = pos(s0, "lead");
    const s1 = apply(s0, { type: "move", unitId: "lead", to: { x: from.x + 2, y: from.y } });
    expect(pos(s1, "lead")).toEqual({ x: from.x + 2, y: from.y });
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - 4);
    const s2 = apply(s1, { type: "move", unitId: "lead", to: { x: from.x + 3, y: from.y + 1 } });
    expect(apOf(s2, "lead")).toBe(R.kinds.human.maxAp - 7);
  });

  it("refuses moves it can't afford, onto units, or out of turn", () => {
    const s0 = inCombat(layout, { x: 3, y: 1 });
    const from = pos(s0, "lead");
    const tooFar = { x: from.x + R.kinds.human.maxAp / 2 + 1, y: from.y };
    expect(apply(s0, { type: "move", unitId: "lead", to: tooFar })).toBe(s0);
    expect(apply(s0, { type: "move", unitId: "lead", to: pos(s0, "comp") })).toBe(s0);
    expect(apply(s0, { type: "move", unitId: "dog-a", to: { x: 8, y: 0 } })).toBe(s0);
    const enemyTurn = apply(s0, { type: "endTurn" });
    expect(apply(enemyTurn, { type: "move", unitId: "lead", to: { x: from.x + 1, y: from.y } })).toBe(enemyTurn);
  });
});

describe("what a unit can still do", () => {
  const layout = [
    "...........",
    ".21......a.",
    "...........",
  ];

  it("a unit with AP for a step can move; one without can't act", () => {
    const s0 = inCombat(layout, { x: 3, y: 1 });
    expect(combatOptions(s0, "lead")).toEqual(["move", "attack"]); // the dog is in pistol range
    // Spend 9 of 10 AP: 3 straight steps (6) + 1 diagonal (3). 1 AP buys nothing.
    const from = pos(s0, "lead");
    const s1 = run(s0, [
      { type: "move", unitId: "lead", to: { x: from.x + 3, y: from.y } },
      { type: "move", unitId: "lead", to: { x: from.x + 4, y: from.y + 1 } },
    ]);
    expect(apOf(s1, "lead")).toBe(1);
    expect(canAct(s1, "lead")).toBe(false);
    expect(canAct(s1, "comp")).toBe(true);
  });

  it("a unit boxed in by others can't act even with AP left", () => {
    // A corridor: the companion is stuck between the wall and the leader; the leader can
    // still step towards the dog.
    const s0 = startCombat(build([
      "######",
      "#21.a#",
      "######",
    ]));
    expect(combatOptions(s0, "comp")).toEqual(["attack"]); // can't step, can still shoot
    expect(combatOptions(s0, "lead")).toContain("move");
  });

  it("nobody can act outside combat", () => {
    expect(canAct(build(layout), "lead")).toBe(false);
  });
});

describe("turns", () => {
  const layout = [
    ".........a",
    "21........",
    ".........b",
  ];

  it("hostiles move towards the party within their AP, then a new round starts", () => {
    const s0 = inCombat(layout, { x: 3, y: 1 });
    let s = apply(s0, { type: "endTurn" });
    expect(s.combat?.side).toBe("hostile");

    const plan = nextEnemyMove(s)!;
    expect(plan.unitId).toBe("dog-a");
    s = apply(s, { type: "enemyAct" });
    expect(pos(s, "dog-a")).toEqual(plan.path[plan.path.length - 1]);
    expect(pos(s, "dog-a").x).toBeLessThan(9);
    expect(apOf(s, "dog-a")).toBeGreaterThanOrEqual(0);

    s = apply(s, { type: "enemyAct" }); // dog-b
    expect(s.combat?.acted).toEqual(["dog-a", "dog-b"]);
    s = apply(s, { type: "enemyAct" }); // nobody left: new round
    expect(s.combat).toMatchObject({ side: "party", round: 2, acted: [] });
    expect(apOf(s, "lead")).toBe(R.kinds.human.maxAp);
    expect(apOf(s, "dog-a")).toBe(R.kinds.dog.maxAp);
  });

  it("a dog next to a party member stays put", () => {
    const s0 = inCombat(["21.a...."], { x: 2, y: 0 });
    const s = run(s0, [{ type: "endTurn" }]);
    const bites = Math.floor(R.kinds.dog.maxAp / R.weapons.bite.apCost);
    expect(nextEnemyMove(s)).toMatchObject({ unitId: "dog-a", path: [], steps: Array(bites).fill({ type: "attack", target: "lead", weapon: "bite" }) });
  });

  it("a whole fight replays identically", () => {
    const actions: Action[] = [
      { type: "travelTo", to: { x: 3, y: 1 } }, { type: "advance" },
      { type: "move", unitId: "lead", to: { x: 4, y: 1 } },
      { type: "endTurn" }, { type: "enemyAct" }, { type: "enemyAct" }, { type: "enemyAct" },
      { type: "move", unitId: "comp", to: { x: 3, y: 0 } },
      { type: "endTurn" }, { type: "enemyAct" }, { type: "enemyAct" }, { type: "enemyAct" },
    ];
    const a = run(build(layout), actions), b = run(build(layout), actions);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.combat?.round).toBe(3);
  });
});

// ---------------------------------------------------------------------------------------
// Attacks and the end of a fight

const withUnits = (s: GameState, patch: Record<string, Partial<GameState["units"][number]>>): GameState => ({
  ...s,
  units: s.units.map((u) => (patch[u.id] ? { ...u, ...patch[u.id] } : u)),
});
const attack = (unitId: string, targetId: string, weapon: WeaponId = "pistol"): Action => ({
  type: "attack", unitId, targetId, weapon,
});

describe("attacks", () => {
  it("a hit spends AP and deals damage; the last hostile down wins the fight", () => {
    const twoShots = 2 * R.weapons.pistol.damage;
    const s0 = withUnits(startCombat(build(["1..a......"])), { "dog-a": { hp: twoShots } });
    const s1 = apply(s0, attack("lead", "dog-a"));
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - R.weapons.pistol.apCost);
    expect(unitById(s1, "dog-a")!.hp).toBe(twoShots - R.weapons.pistol.damage);
    expect(s1.events).toEqual([expect.objectContaining({ type: "attack", hit: true, effect: null })]);
    const s2 = apply(s1, attack("lead", "dog-a"));
    expect(unitById(s2, "dog-a")).toBeUndefined();
    expect(s2.combat).toBeNull();
    expect(s2.events.map((e) => e.type)).toEqual(["attack", "victory"]);
  });

  it("a miss spends the AP and does nothing else", () => {
    const s0 = startCombat(build(["1......=a."]));
    const s1 = apply(s0, attack("lead", "dog-a"));
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - R.weapons.pistol.apCost);
    expect(unitById(s1, "dog-a")!.hp).toBe(R.kinds.dog.maxHp);
    expect(s1.events).toEqual([expect.objectContaining({ hit: false, damage: 0 })]);
  });

  it("is refused without the AP, out of turn, or against a friend", () => {
    const s0 = startCombat(build(["12a......"]));
    const poor: GameState = { ...s0, combat: { ...s0.combat!, ap: { ...s0.combat!.ap, lead: 3 } } };
    expect(apply(poor, attack("lead", "dog-a"))).toBe(poor);
    const theirs = apply(s0, { type: "endTurn" });
    expect(apply(theirs, attack("lead", "dog-a"))).toBe(theirs);
    expect(apply(s0, attack("lead", "comp"))).toBe(s0);
  });
});

describe("knock-out, defeat and victory", () => {
  it("dogs go for the weakest; the party is beaten when everyone is down", () => {
    const s0 = withUnits(startCombat(build(["a1.", "b2."])), { lead: { hp: 2 }, comp: { hp: 3 } });
    const s1 = apply(apply(s0, { type: "endTurn" }), { type: "enemyAct" });
    expect(unitById(s1, "lead")).toMatchObject({ hp: 0, condition: "down" }); // weakest first
    expect(s1.outcome).toBeNull();
    expect(combatOptions(s1, "lead")).toEqual([]); // knocked out: can't act
    const s2 = apply(s1, { type: "enemyAct" });
    expect(unitById(s2, "comp")!.condition).toBe("down");
    expect(s2.outcome).toBe("defeat");
    expect(s2.events.at(-1)).toEqual({ type: "defeat" });
    expect(apply(s2, { type: "enemyAct" })).toBe(s2); // nothing happens after the end
  });

  it("knocked-out units can't be attacked, and get up after a victory", () => {
    const s0 = withUnits(startCombat(build(["12..a....."])), {
      comp: { hp: 0, condition: "down" },
      "dog-a": { hp: R.weapons.pistol.damage },
    });
    const dog = unitById(s0, "dog-a")!;
    expect(dog).toBeDefined();
    const s1 = apply(s0, attack("lead", "dog-a"));
    expect(s1.combat).toBeNull();
    expect(unitById(s1, "comp")).toMatchObject({ condition: "standing", hp: 1 });
  });
});

describe("the pack", () => {
  it("scatters once half of it is gone, and a dog out of sight has fled", () => {
    // Dog b runs right; from x=9 it's past the leader's sight range.
    const s0 = withUnits(startCombat(build(["1a..b........."])), { "dog-a": { hp: R.weapons.pistol.damage } });
    const s1 = apply(s0, attack("lead", "dog-a"));
    expect(unitById(s1, "dog-a")).toBeUndefined();
    expect(s1.combat).not.toBeNull();
    const s2 = apply(s1, { type: "endTurn" });
    expect(nextEnemyMove(s2)).toMatchObject({ unitId: "dog-b", fleeing: true, steps: [] });
    const s3 = apply(s2, { type: "enemyAct" });
    expect(unitById(s3, "dog-b")).toBeUndefined();
    expect(s3.events.map((e) => e.type)).toEqual(["fled", "victory"]);
    expect(s3.combat).toBeNull();
  });

  it("a dog that can reach its target walks up and bites in the same turn", () => {
    const s0 = startCombat(build(["1...a....."]));
    const s1 = apply(apply(s0, { type: "endTurn" }), { type: "enemyAct" });
    expect(pos(s1, "dog-a")).toEqual({ x: 1, y: 0 });
    const left = R.kinds.dog.maxAp - 6; // three straight steps
    const bites = Math.floor(left / R.weapons.bite.apCost);
    expect(bites).toBeGreaterThan(0);
    expect(unitById(s1, "lead")!.hp).toBe(R.kinds.human.maxHp - bites * R.weapons.bite.damage);
  });
});

describe("events", () => {
  it("describe only the latest action", () => {
    const s1 = apply(startCombat(build(["1..a......"])), attack("lead", "dog-a"));
    expect(s1.combat).not.toBeNull();
    expect(s1.events).toHaveLength(1);
    expect(apply(s1, { type: "endTurn" }).events).toEqual([]);
  });
});

describe("a whole fight", () => {
  it("plays out the same way on replay, and the state survives JSON", () => {
    // A blunt bot: walk into the dog pack, shoot whatever can be shot, end the turn.
    let s = buildState(DEFAULT_SCENARIO);
    const log: Action[] = [];
    const act = (a: Action): void => {
      const next = apply(s, a);
      if (next !== s) log.push(a);
      s = next;
    };
    act({ type: "travelTo", to: { x: 9, y: 11 } });
    for (let i = 0; i < 400 && s.combat === null && s.destination !== null; i++) act({ type: "advance" });
    expect(s.combat).not.toBeNull();

    for (let i = 0; i < 400 && s.combat && !s.outcome; i++) {
      if (s.combat.side === "hostile") {
        act({ type: "enemyAct" });
        continue;
      }
      const shooter = s.party.find((id) => canAct(s, id) && combatOptions(s, id).includes("attack"));
      const target = shooter && s.units.find((u) => canAttack(s, unitById(s, shooter)!, u));
      if (shooter && target) act(attack(shooter, target.id));
      else act({ type: "endTurn" });
    }
    expect(s.combat === null || s.outcome === "defeat").toBe(true);
    expect(log.reduce(apply, buildState(DEFAULT_SCENARIO))).toEqual(s);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
