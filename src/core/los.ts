import type { Pos } from "./grid";
import { tileAt, type GridMap } from "./map";

/**
 * The tiles a straight line from a to b passes through, endpoints included (Bresenham).
 * Symmetric: the line between two tiles is the same whichever end you start from.
 */
export function lineTiles(a: Pos, b: Pos): Pos[] {
  // Canonical order, so a→b and b→a trace the same tiles.
  const flip = a.x > b.x || (a.x === b.x && a.y > b.y);
  const [p, q] = flip ? [b, a] : [a, b];
  const dx = Math.abs(q.x - p.x), dy = -Math.abs(q.y - p.y);
  const sx = p.x < q.x ? 1 : -1, sy = p.y < q.y ? 1 : -1;
  let err = dx + dy;
  let x = p.x, y = p.y;
  const out: Pos[] = [{ x, y }];
  while (x !== q.x || y !== q.y) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    out.push({ x, y });
  }
  return flip ? out.reverse() : out;
}

/**
 * Whether a and b can see each other: no wall between them. Low obstacles are half-height
 * and don't block sight; units don't block sight either (for now).
 */
export function hasLineOfSight(map: GridMap, a: Pos, b: Pos): boolean {
  const tiles = lineTiles(a, b);
  for (let i = 1; i < tiles.length - 1; i++) {
    if (tileAt(map, tiles[i]!) === "wall") return false;
  }
  return true;
}
