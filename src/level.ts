import { TILE, drawSprite } from "./assets";
import { TILE_TYPES, LEGEND, type TileDef, type TileType } from "./tiles";

export interface Camera { x: number; y: number; w: number; h: number }
export interface TilePos { x: number; y: number }

/** `null` marks void: outside the playable map. Void is solid and not drawn. */
type Cell = TileType | null;

export class Level {
  readonly width: number;
  readonly height: number;
  readonly spawn: TilePos = { x: 1, y: 1 };
  private tiles: Cell[] = [];

  constructor(rows: readonly string[]) {
    this.height = rows.length;
    this.width = Math.max(...rows.map((r) => r.length));
    for (let y = 0; y < this.height; y++) {
      const row = rows[y] ?? "";
      for (let x = 0; x < this.width; x++) {
        const ch = row[x] ?? " ";
        if (ch === "@") this.spawn = { x, y };
        this.tiles.push(LEGEND[ch] ?? null);
      }
    }
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): Cell {
    return this.inBounds(x, y) ? (this.tiles[y * this.width + x] ?? null) : null;
  }

  set(x: number, y: number, type: Cell): void {
    if (this.inBounds(x, y)) this.tiles[y * this.width + x] = type;
  }

  private def(x: number, y: number): TileDef | null {
    const t = this.get(x, y);
    return t === null ? null : TILE_TYPES[t];
  }

  isSolid(x: number, y: number): boolean {
    return this.def(x, y)?.solid ?? true; // void blocks movement too
  }

  interactable(x: number, y: number): boolean {
    return typeof this.def(x, y)?.interact === "function";
  }

  interact(x: number, y: number): void {
    this.def(x, y)?.interact?.(this, x, y);
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(this.width - 1, Math.floor((cam.x + cam.w) / TILE));
    const y1 = Math.min(this.height - 1, Math.floor((cam.y + cam.h) / TILE));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const def = this.def(x, y);
        if (!def) continue;
        const id = typeof def.sprite === "function" ? def.sprite(this, x, y) : def.sprite;
        drawSprite(ctx, id, x * TILE, y * TILE);
      }
    }
  }
}

// Starter layout: two rooms and a corridor, joined by doors.
export const LEVEL_1: readonly string[] = [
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
