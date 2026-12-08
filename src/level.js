import { TILE, drawSprite } from "./assets.js";
import { TILE_TYPES, LEGEND } from "./tiles.js";

export class Level {
  constructor(rows) {
    this.height = rows.length;
    this.width = Math.max(...rows.map((r) => r.length));
    this.tiles = [];
    this.spawn = { x: 1, y: 1 };
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const ch = rows[y][x] ?? " ";
        if (ch === "@") this.spawn = { x, y };
        this.tiles.push(LEGEND[ch] ?? null); // null = void (outside the map)
      }
    }
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x, y) {
    return this.inBounds(x, y) ? this.tiles[y * this.width + x] : null;
  }

  set(x, y, type) {
    if (this.inBounds(x, y)) this.tiles[y * this.width + x] = type;
  }

  isSolid(x, y) {
    const t = this.get(x, y);
    return t === null || TILE_TYPES[t].solid; // void blocks movement too
  }

  interactable(x, y) {
    const t = this.get(x, y);
    return t !== null && typeof TILE_TYPES[t].interact === "function";
  }

  interact(x, y) {
    if (this.interactable(x, y)) TILE_TYPES[this.get(x, y)].interact(this, x, y);
  }

  draw(ctx, cam) {
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(this.width - 1, Math.floor((cam.x + cam.w) / TILE));
    const y1 = Math.min(this.height - 1, Math.floor((cam.y + cam.h) / TILE));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const t = this.get(x, y);
        if (t === null) continue;
        const def = TILE_TYPES[t];
        const id = typeof def.sprite === "function" ? def.sprite(this, x, y) : def.sprite;
        drawSprite(ctx, id, x * TILE, y * TILE);
      }
    }
  }
}

// Starter layout: two rooms and a corridor, joined by doors.
export const LEVEL_1 = [
  "##########                ",
  "#........#   ############ ",
  "#........#   #..........# ",
  "#...@....#####..........# ",
  "#........D...D..........# ",
  "#........#####..........# ",
  "####D#####   #####D###### ",
  "   #.#           #.#      ",
  "   #.#############.#      ",
  "   #...............#      ",
  "   #################      ",
];
