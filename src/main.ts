import { TILE, BG_COLOR, loadAssets } from "./assets";
import { Level, LEVEL_1, type Camera } from "./level";
import { Player } from "./player";
import { initInput, moveVector, consumeInteract, pointerState, type Vec2 } from "./input";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing #game canvas");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("2D canvas not supported");

const buildEl = document.querySelector<HTMLElement>("#build");
if (buildEl) buildEl.textContent = __BUILD_LABEL__;

const MIN_TILES_VISIBLE = 14; // along the shorter screen axis
let scale = 1;
const cam: Camera = { x: 0, y: 0, w: 0, h: 0 };

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
  canvas!.width = w;
  canvas!.height = h;
  // Integer scale keeps pixels crisp.
  scale = Math.max(1, Math.floor(Math.min(w, h) / (MIN_TILES_VISIBLE * TILE)));
  cam.w = w / scale;
  cam.h = h / scale;
}

const level = new Level(LEVEL_1);
const player = new Player(level.spawn.x, level.spawn.y);

function screenToWorld(sx: number, sy: number): Vec2 {
  const dpr = window.devicePixelRatio || 1;
  return { x: (sx * dpr) / scale + cam.x, y: (sy * dpr) / scale + cam.y };
}

/** Centre of a world tile, in screen (CSS) pixels. */
function tileToScreen(tx: number, ty: number): Vec2 {
  const dpr = window.devicePixelRatio || 1;
  return {
    x: (((tx + 0.5) * TILE - cam.x) * scale) / dpr,
    y: (((ty + 0.5) * TILE - cam.y) * scale) / dpr,
  };
}

// Debug handle for the console and automated checks (.claude/skills/verify-game).
declare global {
  interface Window {
    __game?: { level: Level; player: Player; tileToScreen: typeof tileToScreen };
  }
}
window.__game = { level, player, tileToScreen };

function update(dt: number): void {
  let move = moveVector();
  const p = pointerState();

  if (p.tapped) {
    const w = screenToWorld(p.tapped.x, p.tapped.y);
    const tx = Math.floor(w.x / TILE), ty = Math.floor(w.y / TILE);
    if (level.interactable(tx, ty) && player.canReach(tx, ty)) level.interact(tx, ty);
  }
  if (p.down && move.x === 0 && move.y === 0) {
    const w = screenToWorld(p.x, p.y);
    const dx = w.x - player.cx, dy = w.y - player.cy;
    const d = Math.hypot(dx, dy);
    if (d > 2) move = { x: dx / d, y: dy / d };
  }

  player.update(dt, move, level);

  if (consumeInteract()) {
    const t = player.target(level);
    if (t) level.interact(t.x, t.y);
  }

  // Camera follows the player, clamped to the level when it is larger than the view.
  const lw = level.width * TILE, lh = level.height * TILE;
  cam.x = lw <= cam.w ? (lw - cam.w) / 2 : Math.min(Math.max(player.cx - cam.w / 2, 0), lw - cam.w);
  cam.y = lh <= cam.h ? (lh - cam.h) / 2 : Math.min(Math.max(player.cy - cam.h / 2, 0), lh - cam.h);
}

function draw(ctx: CanvasRenderingContext2D): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(scale, 0, 0, scale, -Math.round(cam.x * scale), -Math.round(cam.y * scale));

  level.draw(ctx, cam);

  // Highlight whatever the player would interact with.
  const t = player.target(level);
  if (t) {
    ctx.strokeStyle = "rgba(255, 220, 120, 0.8)";
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(t.x * TILE + 0.5 / scale, t.y * TILE + 0.5 / scale, TILE - 1 / scale, TILE - 1 / scale);
  }

  player.draw(ctx);
}

let last = 0;
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 1 / 20); // clamp big gaps (tab switches)
  last = now;
  update(dt);
  draw(ctx!);
  requestAnimationFrame(frame);
}

async function start(): Promise<void> {
  await loadAssets();
  resize();
  addEventListener("resize", resize);
  initInput(canvas!);
  requestAnimationFrame((now) => { last = now; frame(now); });
}

void start();
