import { describe, expect, it } from "vitest";
import { buildState, type ScenarioDef } from "../scenarios/types";
import { dogPack } from "../scenarios/dog-pack";
import { apply, type Action } from "./actions";
import { samePos, type Pos } from "./grid";
import { leader, unitById, type GameState } from "./state";

function scenario(layout: string[], partySize = 2, hostile = false): GameState {
  const all: ScenarioDef["units"] = [
    { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human" },
    { marker: "2", id: "comp", name: "Comp", faction: "party", kind: "human" },
    { marker: "3", id: "third", name: "Third", faction: "party", kind: "human" },
  ];
  const units = all.slice(0, partySize);
  return buildState({
    id: "test",
    title: "test",
    layout,
    units: hostile ? [...units, { marker: "d", id: "dog", name: "Dog", faction: "hostile", kind: "dog" }] : units,
  });
}

/** Walks until the party stops (or a step limit), checking no two units ever overlap. */
function walk(state: GameState, to: Pos, limit = 200): GameState {
  let s = apply(state, { type: "travelTo", to });
  for (let i = 0; i < limit && s.destination !== null; i++) {
    s = apply(s, { type: "advance" });
    const seen = new Set(s.units.map((u) => `${u.pos.x},${u.pos.y}`));
    expect(seen.size).toBe(s.units.length);
  }
  return s;
}

const pos = (s: GameState, id: string): Pos => unitById(s, id)!.pos;

describe("travelTo / advance", () => {
  it("walks the leader to the clicked tile, followers trailing behind", () => {
    const s = walk(scenario(["21......"]), { x: 6, y: 0 });
    expect(pos(s, "lead")).toEqual({ x: 6, y: 0 });
    expect(pos(s, "comp")).toEqual({ x: 5, y: 0 });
    expect(s.destination).toBeNull();
    expect(s.route).toEqual([]);
  });

  it("in the open, the leader walks around the companion instead of through him", () => {
    const s0 = scenario([
      ".....",
      "..1..",
      "..2..",
      ".....",
      ".....",
    ]);
    const first = apply(s0, { type: "travelTo", to: { x: 2, y: 4 } }).route[0]!;
    expect(first).not.toEqual({ x: 2, y: 2 });
    const s = walk(s0, { x: 2, y: 4 });
    expect(pos(s, "lead")).toEqual({ x: 2, y: 4 });
    expect(pos(s, "comp")).toEqual({ x: 2, y: 3 });
  });

  it("ignores clicks on unreachable tiles", () => {
    const s = scenario(["12#."]);
    expect(apply(s, { type: "travelTo", to: { x: 3, y: 0 } })).toBe(s);
    expect(apply(s, { type: "travelTo", to: { x: 2, y: 0 } })).toBe(s);
  });

  it("walking back through the line in a corridor swaps places instead of overlapping", () => {
    const s0 = scenario([
      "#######",
      "#..321#",
      "#######",
    ], 3);
    let s = walk(s0, { x: 1, y: 1 });
    expect(pos(s, "lead")).toEqual({ x: 1, y: 1 });
    // ...and walking on, the line re-forms behind the leader.
    s = walk(s, { x: 5, y: 1 });
    expect([pos(s, "lead"), ...s.party.slice(1).map((id) => pos(s, id))].map((p) => p.x)).toEqual([5, 4, 3]);
  });

  it("a follower still next to the leader doesn't step backwards when the leader turns", () => {
    const s0 = scenario([
      ".....",
      "..1..",
      "..2..",
      ".....",
      ".....",
    ]);
    // Leader's first step goes around the companion; the companion stays next to it.
    const s1 = apply(apply(s0, { type: "travelTo", to: { x: 2, y: 4 } }), { type: "advance" });
    expect(pos(s1, "comp")).toEqual({ x: 2, y: 2 });
  });

  it("plans routes around hostile units, never onto them", () => {
    const s0 = scenario([
      ".....",
      "21.d.",
      ".....",
    ], 2, true);
    const route = apply(s0, { type: "travelTo", to: { x: 4, y: 1 } }).route;
    expect(route[route.length - 1]).toEqual({ x: 4, y: 1 });
    expect(route.some((p) => p.x === 3 && p.y === 1)).toBe(false);
  });

  it("a stray follower walks back towards the line", () => {
    let s = scenario([
      "1.......",
      "........",
      "......2.",
    ]);
    s = walk(s, { x: 2, y: 0 });
    for (let i = 0; i < 6; i++) s = walk(s, { x: i % 2 === 0 ? 3 : 2, y: 0 });
    const l = leader(s).pos, c = pos(s, "comp");
    expect(Math.max(Math.abs(l.x - c.x), Math.abs(l.y - c.y))).toBeLessThanOrEqual(1);
  });
});

describe("determinism", () => {
  it("replaying the same action log gives an identical state", () => {
    const actions: Action[] = [{ type: "travelTo", to: { x: 20, y: 11 } }];
    for (let i = 0; i < 12; i++) actions.push({ type: "advance" });
    actions.push({ type: "travelTo", to: { x: 2, y: 12 } });
    for (let i = 0; i < 30; i++) actions.push({ type: "advance" });

    const run = (): GameState => actions.reduce(apply, buildState(dogPack));
    const a = run(), b = run();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(samePos(leader(a).pos, buildState(dogPack).units[0]!.pos)).toBe(false);
  });

  it("the state survives a JSON round trip unchanged", () => {
    const s = walk(buildState(dogPack), { x: 8, y: 8 });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
