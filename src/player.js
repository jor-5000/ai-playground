import { TILE, drawSprite } from "./assets.js";

const SPEED = 48;  // pixels per second
const HIT_W = 6;   // hitbox size in pixels (smaller than a tile, so 1-wide gaps are passable)
const HIT_H = 6;
const REACH = 5;   // how far past the hitbox edge the player can interact

export class Player {
  constructor(tileX, tileY) {
    // x, y = top-left of the hitbox, in floating-point world pixels.
    this.x = tileX * TILE + (TILE - HIT_W) / 2;
    this.y = tileY * TILE + (TILE - HIT_H) / 2;
    this.facing = { x: 0, y: 1 };
    this.sprite = 4;
  }

  get cx() { return this.x + HIT_W / 2; }
  get cy() { return this.y + HIT_H / 2; }

  update(dt, move, level) {
    let { x: dx, y: dy } = move;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    if (len > 0.01) {
      this.facing = Math.abs(dx) > Math.abs(dy)
        ? { x: Math.sign(dx), y: 0 }
        : { x: 0, y: Math.sign(dy) };
    }
    // Resolve each axis separately so the player slides along walls.
    this.x += dx * SPEED * dt;
    this.resolve(level, "x", dx);
    this.y += dy * SPEED * dt;
    this.resolve(level, "y", dy);
  }

  resolve(level, axis, dir) {
    if (dir === 0) return;
    const tx0 = Math.floor(this.x / TILE), tx1 = Math.floor((this.x + HIT_W - 1e-6) / TILE);
    const ty0 = Math.floor(this.y / TILE), ty1 = Math.floor((this.y + HIT_H - 1e-6) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!level.isSolid(tx, ty)) continue;
        if (axis === "x") this.x = dir > 0 ? tx * TILE - HIT_W : (tx + 1) * TILE;
        else this.y = dir > 0 ? ty * TILE - HIT_H : (ty + 1) * TILE;
      }
    }
  }

  // Tile the player is facing, if it is interactable; else any interactable
  // tile touching the player's reach box. Returns {x, y} or null.
  target(level) {
    const fx = this.cx + this.facing.x * (HIT_W / 2 + REACH);
    const fy = this.cy + this.facing.y * (HIT_H / 2 + REACH);
    const tx = Math.floor(fx / TILE), ty = Math.floor(fy / TILE);
    if (level.interactable(tx, ty)) return { x: tx, y: ty };

    let best = null, bestD = Infinity;
    const x0 = Math.floor((this.x - REACH) / TILE), x1 = Math.floor((this.x + HIT_W + REACH) / TILE);
    const y0 = Math.floor((this.y - REACH) / TILE), y1 = Math.floor((this.y + HIT_H + REACH) / TILE);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!level.interactable(x, y)) continue;
        const d = Math.hypot((x + 0.5) * TILE - this.cx, (y + 0.5) * TILE - this.cy);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
    }
    return best;
  }

  // Can the player reach tile (tx, ty) from where they stand?
  canReach(tx, ty) {
    const nx = Math.max(tx * TILE, Math.min(this.cx, (tx + 1) * TILE));
    const ny = Math.max(ty * TILE, Math.min(this.cy, (ty + 1) * TILE));
    return Math.hypot(nx - this.cx, ny - this.cy) <= HIT_W / 2 + REACH;
  }

  draw(ctx) {
    // Sprite is 8x8; align its bottom with the hitbox bottom, centred horizontally.
    const sx = Math.round(this.cx - TILE / 2);
    const sy = Math.round(this.y + HIT_H - TILE);
    drawSprite(ctx, this.sprite, sx, sy, this.facing.x < 0);
  }
}
