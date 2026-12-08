// Tile type registry. A level is a grid of these type keys.
//   solid:    blocks movement
//   sprite:   sheet index, or a function (level, x, y) => index for autotiling
//   interact: optional (level, x, y) => void, called when the player uses the tile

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
};

// Characters used in ASCII level layouts.
export const LEGEND = {
  ".": "floor",
  "#": "wall",
  "D": "door",
  "@": "floor", // player spawn
};

// Pick a wall sprite from its neighbours. Walls with no wall directly below
// show their front face; walls with a wall below are drawn as the top edge.
function wallSprite(level, x, y) {
  const isWall = (dx, dy) => {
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
