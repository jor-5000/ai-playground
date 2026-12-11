// Positions on the square logical grid. All game rules use tile coordinates;
// screen coordinates exist only in src/render/.

export interface Pos {
  readonly x: number;
  readonly y: number;
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

/** True when b is one of the 8 tiles around a. */
export function isAdjacent(a: Pos, b: Pos): boolean {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
}

export function isDiagonalStep(a: Pos, b: Pos): boolean {
  return a.x !== b.x && a.y !== b.y;
}

/** The 8 neighbour offsets. Straight steps first, so ties prefer straight moves. */
export const DIRS: readonly Pos[] = [
  { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
  { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 },
];
