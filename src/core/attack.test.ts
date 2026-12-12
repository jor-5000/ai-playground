import { describe, expect, it } from "vitest";
import { buildState } from "../scenarios/types";
import { assessAttack, coverAgainst } from "./attack";
import { HIT_THRESHOLD, WEAPONS } from "./rules";
import { unitById, type GameState } from "./state";

function build(layout: string[]): GameState {
  return buildState({
    id: "test",
    title: "test",
    layout,
    units: [
      { marker: "1", id: "shooter", name: "Shooter", faction: "party", kind: "human" },
      { marker: "a", id: "dog", name: "Dog", faction: "hostile", kind: "dog" },
    ].filter((u) => layout.join("").includes(u.marker)) as Parameters<typeof buildState>[0]["units"],
  });
}

const assess = (layout: string[]) => {
  const s = build(layout);
  return assessAttack(s.map, unitById(s, "shooter")!, unitById(s, "dog")!);
};

describe("cover", () => {
  it("is directional: a low obstacle protects only from its side", () => {
    const s = build([
      ".......",
      "...=a..",
      ".......",
    ]);
    expect(coverAgainst(s.map, { x: 0, y: 1 }, { x: 4, y: 1 })).toBe("half"); // shot from the left
    expect(coverAgainst(s.map, { x: 6, y: 1 }, { x: 4, y: 1 })).toBe("none"); // flanked from the right
    expect(coverAgainst(s.map, { x: 4, y: 0 }, { x: 4, y: 1 })).toBe("none"); // from above
  });

  it("a wall beside the target on the attacker's side is full cover", () => {
    const s = build([
      ".......",
      "....#a.",
      ".......",
    ]);
    expect(coverAgainst(s.map, { x: 2, y: 0 }, { x: 5, y: 1 })).toBe("full");
  });
});

describe("attacks", () => {
  it("are a pure function of the situation", () => {
    const layout = ["1.....=a."];
    expect(assess(layout)).toEqual(assess(layout));
  });

  it("can't be made out of range or without line of sight", () => {
    expect(assess(["1.........a"]).blocker).toBe("out-of-range");
    expect(assess(["1..#..a"]).blocker).toBe("no-line-of-sight");
    expect(assess(["1..=..a"]).blocker).toBeNull(); // low obstacles don't block sight
  });

  it("hit in the open at short range, miss at long range, worse behind cover", () => {
    expect(assess(["1..a......"])).toMatchObject({ hit: true, rating: "clear" });
    expect(assess(["1.......a."])).toMatchObject({ hit: false, modifiers: ["long range"] });
    const covered = assess(["1....=a..."]);
    expect(covered.modifiers).toContain("half cover");
    expect(covered.hit).toBe(false);
    expect(assess(["1.....a..."]).hit).toBe(true); // same distance, no cover
  });

  it("the rating is honest: Clear shots always hit, Long shots always miss", () => {
    // Every shooter position around a dog in half cover, across the whole range.
    const rows = 13, cols = 13, target = { x: 6, y: 6 };
    let clear = 0, long = 0, risky = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (x === target.x && y === target.y) continue;
        if (x === 5 && y === 6) continue; // the obstacle
        const layout = Array.from({ length: rows }, (_, ry) =>
          Array.from({ length: cols }, (_, rx) =>
            rx === x && ry === y ? "1" : rx === target.x && ry === target.y ? "a" : rx === 5 && ry === 6 ? "=" : ".",
          ).join(""),
        );
        const a = assess(layout);
        if (a.blocker) continue;
        if (a.rating === "clear") { clear++; expect(a.hit).toBe(true); }
        if (a.rating === "long") { long++; expect(a.hit).toBe(false); }
        if (a.rating === "risky") risky++;
      }
    }
    expect(clear).toBeGreaterThan(0);
    expect(long).toBeGreaterThan(0);
    expect(risky).toBeGreaterThan(0);
  });

  it("melee reaches only adjacent targets and always hits", () => {
    const s = build(["a1."]);
    const dog = unitById(s, "dog")!, shooter = unitById(s, "shooter")!;
    expect(assessAttack(s.map, dog, shooter)).toMatchObject({ blocker: null, hit: true });
    const far = build(["a.1"]);
    expect(assessAttack(far.map, unitById(far, "dog")!, unitById(far, "shooter")!).blocker).toBe("out-of-range");
    expect(WEAPONS.bite.melee).toBe(true);
    expect(HIT_THRESHOLD).toBeGreaterThan(0);
  });
});
