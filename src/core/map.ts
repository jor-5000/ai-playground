import type { Pos } from "./grid";

/**
 * - `floor`: walkable.
 * - `wall`: blocks movement; full-height.
 * - `low`: a half-height obstacle (low wall, debris, a wrecked car). Blocks movement;
 *   will give half cover once cover exists.
 */
export type TileKind = "floor" | "wall" | "low";

export interface GridMap {
  readonly width: number;
  readonly height: number;
  /** Row-major, `width * height` entries. */
  readonly tiles: readonly TileKind[];
}

export function inBounds(map: GridMap, p: Pos): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height;
}

/** The tile at p, or null outside the map. */
export function tileAt(map: GridMap, p: Pos): TileKind | null {
  if (!inBounds(map, p)) return null;
  return map.tiles[p.y * map.width + p.x] ?? null;
}

/** Whether the ground at p can be stood on (ignores units). */
export function isWalkable(map: GridMap, p: Pos): boolean {
  return tileAt(map, p) === "floor";
}
