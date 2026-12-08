import type { SpriteId } from "./assets";
import type { Level } from "./level";

export interface TileDef {
  /** Blocks movement. */
  solid: boolean;
  /** Fixed sprite, or a function of the tile's surroundings (autotiling). */
  sprite: SpriteId | ((level: Level, x: number, y: number) => SpriteId);
  /** Called when the player uses this tile. */
  interact?: (level: Level, x: number, y: number) => void;
}

// Tile type registry. A level is a grid of these type keys.
export const TILE_TYPES = {
  floor: {
    solid: false,
    sprite: 17,
  },

  wall: {
    solid: true,
    sprite: wallSprite,
  },

  door: {
    solid: true,
    sprite: 36,
    interact(level, x, y) {
      // Opening a door simply removes it, leaving floor underneath.
      level.set(x, y, "floor");
    },
  },

  chest: {
    solid: true,
    sprite: 92,
    interact(level, x, y) {
      level.set(x, y, "chestOpen");
    },
  },

  // An opened chest stays in place and keeps blocking movement.
  chestOpen: {
    solid: true,
    sprite: 122,
  },
} satisfies Record<string, TileDef>;

export type TileType = keyof typeof TILE_TYPES;

// Characters used in ASCII level layouts.
export const LEGEND: Record<string, TileType> = {
  ".": "floor",
  "#": "wall",
  "D": "door",
  "C": "chest",
  "@": "floor", // player spawn
};

// Pick a wall sprite from its neighbours.
function wallSprite(level: Level, x: number, y: number): SpriteId {
  const isWall = (dx: number, dy: number): boolean => {
    const t = level.get(x + dx, y + dy);
    return t === "wall" || t === "door";
  };
  const n = isWall(0, -1), e = isWall(1, 0), s = isWall(0, 1), w = isWall(-1, 0);

  // Horizontal runs show the front face; run ends get a capped corner.
  if (e && w) return 1;
  if (e) return 64;
  if (w) return 65;
  if (!s && !n) return 1; // isolated block
  // Vertical run: a thin line on the edge facing the walkable side, so the
  // drawn wall lines up with where collision actually stops the player.
  const floorE = level.get(x + 1, y) !== null;
  const floorW = level.get(x - 1, y) !== null;
  if (floorE && !floorW) return 50;
  return 16;
}
