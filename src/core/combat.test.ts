import { describe, expect, it } from "vitest";
import { buildState, type ScenarioDef } from "../scenarios/types";
import { apply, type Action } from "./actions";
import { apOf, canAct, combatOptions, nextEnemyMove, spotted, startCombat } from "./combat";
import { hasLineOfSight, lineTiles } from "./los";
import { MAX_AP } from "./rules";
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
    expect(apOf(s, "lead")).toBe(MAX_AP);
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
    expect(apOf(s1, "lead")).toBe(MAX_AP - 4);
    const s2 = apply(s1, { type: "move", unitId: "lead", to: { x: from.x + 3, y: from.y + 1 } });
    expect(apOf(s2, "lead")).toBe(MAX_AP - 7);
  });

  it("refuses moves it can't afford, onto units, or out of turn", () => {
    const s0 = inCombat(layout, { x: 3, y: 1 });
    const from = pos(s0, "lead");
    const tooFar = { x: from.x + MAX_AP / 2 + 1, y: from.y };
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
    expect(combatOptions(s0, "lead")).toEqual(["move"]);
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
    expect(canAct(s0, "comp")).toBe(false);
    expect(canAct(s0, "lead")).toBe(true);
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

  it("hostiles walk towards the party within their AP, then a new round starts", () => {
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
    expect(apOf(s, "lead")).toBe(MAX_AP);
    expect(apOf(s, "dog-a")).toBe(MAX_AP);
  });

  it("a dog next to a party member stays put", () => {
    const s0 = inCombat(["21.a...."], { x: 2, y: 0 });
    const s = run(s0, [{ type: "endTurn" }]);
    expect(nextEnemyMove(s)).toEqual({ unitId: "dog-a", path: [] });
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
