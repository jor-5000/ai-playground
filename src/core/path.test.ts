import { describe, expect, it } from "vitest";
import type { Pos } from "./grid";
import type { GridMap, TileKind } from "./map";
import { findPath as find, pathCost } from "./path";
import { DEFAULT_RULES } from "./rules";

const costs = DEFAULT_RULES.movement;
const findPath = (map: GridMap, from: Pos, to: Pos, blocked?: (p: Pos) => boolean): Pos[] | null =>
  find(map, costs, from, to, blocked);

function grid(rows: string[]): GridMap {
  const chars: Record<string, TileKind> = { "#": "wall", ".": "floor", "=": "low" };
  return {
    width: rows[0]!.length,
    height: rows.length,
    tiles: rows.flatMap((r) => [...r].map((c) => chars[c]!)),
  };
}

describe("findPath", () => {
  it("returns [] when already at the goal", () => {
    expect(findPath(grid(["..."]), { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });

  it("walks straight along open floor", () => {
    expect(findPath(grid(["...."]), { x: 0, y: 0 }, { x: 3, y: 0 })).toEqual([
      { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 },
    ]);
  });

  it("takes diagonals, at 1.5x the cost of a straight step", () => {
    const map = grid(["...", "...", "..."]);
    const path = findPath(map, { x: 0, y: 0 }, { x: 2, y: 2 })!;
    expect(path).toEqual([{ x: 1, y: 1 }, { x: 2, y: 2 }]);
    expect(pathCost(costs, { x: 0, y: 0 }, path)).toBe(6); // two diagonals at 3
  });

  it("does not cut corners past walls", () => {
    const map = grid([
      "..",
      "#.",
    ]);
    // (0,0) -> (1,1) diagonally would squeeze past the wall at (0,1).
    expect(findPath(map, { x: 0, y: 0 }, { x: 1, y: 1 })).toEqual([{ x: 1, y: 0 }, { x: 1, y: 1 }]);
  });

  it("treats low obstacles as impassable", () => {
    const map = grid([".=.", ".=.", "..."]);
    const path = findPath(map, { x: 0, y: 0 }, { x: 2, y: 0 })!;
    expect(path.some((p) => p.x === 1 && p.y < 2)).toBe(false);
  });

  it("returns null when the goal is unreachable or blocked", () => {
    const map = grid([".#."]);
    expect(findPath(map, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
    expect(findPath(map, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeNull();
    expect(findPath(grid(["..."]), { x: 0, y: 0 }, { x: 2, y: 0 }, (p) => p.x === 1)).toBeNull();
  });

  it("is deterministic", () => {
    const map = grid([
      "........",
      "..##....",
      "......=.",
      "........",
    ]);
    const a = findPath(map, { x: 0, y: 0 }, { x: 7, y: 3 });
    for (let i = 0; i < 5; i++) expect(findPath(map, { x: 0, y: 0 }, { x: 7, y: 3 })).toEqual(a);
  });
});
