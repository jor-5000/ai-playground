// The only module that knows about screen coordinates: drawing, the camera, and
// turning a pointer position into a tile. Game rules never import from here.
//
// The view is flat top-down with solid-colour placeholders (spec: Presentation and input).

import type { Pos } from "../core/grid";
import { tileAt } from "../core/map";
import { leader, type GameState, type Unit } from "../core/state";

const COLORS = {
  background: "#17191b",
  floor: "#33373b",
  gridLine: "#2a2d30",
  wall: "#7b828a",
  wallTop: "#959ca4",
  low: "#8a6c43",
  party: "#4ea1ff",
  hostile: "#e0603a",
  label: "#0d0f10",
  leaderRing: "#ffffff",
  path: "#ffd479",
  unreachable: "#ff5a5a",
} as const;

/** Walking speed on screen, the same for every unit: ms per tile of distance. */
export const WALK_MS_PER_TILE = 200;

/** How long walking from a to b takes on screen (straight-line distance, constant speed). */
export function walkDuration(a: Pos, b: Pos): number {
  return Math.hypot(b.x - a.x, b.y - a.y) * WALK_MS_PER_TILE;
}

const MIN_TILE = 24; // CSS px; below this, the camera scrolls instead of shrinking
const MAX_TILE = 56;

interface Anim {
  readonly from: Pos; // tile coordinates, may be fractional mid-animation
  readonly to: Pos;
  readonly start: number;
  readonly duration: number;
}

export interface Preview {
  /** Hovered tile, if any. */
  readonly hover: Pos | null;
  /** Path the party would walk to `hover`; null when unreachable. */
  readonly path: readonly Pos[] | null;
}

export class View {
  private readonly ctx: CanvasRenderingContext2D;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private tile = MIN_TILE;
  private camX = 0; // CSS px offset of tile (0, 0)'s top-left corner
  private camY = 0;
  private readonly anims = new Map<string, Anim>();
  private readonly shown = new Map<string, Pos>(); // last tile each unit was seen on

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas not supported");
    this.ctx = ctx;
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = this.canvas.clientWidth;
    this.cssH = this.canvas.clientHeight;
    this.canvas.width = Math.floor(this.cssW * this.dpr);
    this.canvas.height = Math.floor(this.cssH * this.dpr);
  }

  /**
   * Notes unit moves so they animate. Call after every state change. Each unit walks from
   * where it is drawn now to its new tile at the same constant speed, so a follower that is
   * mid-step simply carries on instead of jumping.
   */
  sync(state: GameState, now: number): void {
    for (const u of state.units) {
      const prev = this.shown.get(u.id);
      if (prev && (prev.x !== u.pos.x || prev.y !== u.pos.y)) {
        // Start from where the unit is drawn: mid-step if it is still animating, otherwise the
        // tile it was last drawn on (never its new tile, or there'd be nothing to animate).
        const from = this.anims.has(u.id) ? this.displayPos(u, now) : prev;
        this.anims.set(u.id, { from, to: u.pos, start: now, duration: walkDuration(from, u.pos) });
      }
      this.shown.set(u.id, u.pos);
    }
  }

  /** Where a unit is drawn right now, in (possibly fractional) tile coordinates. */
  drawnPos(u: Unit, now: number): Pos {
    return this.displayPos(u, now);
  }

  /** Whether any unit is still animating towards its tile. */
  animating(now: number): boolean {
    for (const a of this.anims.values()) if (now < a.start + a.duration) return true;
    return false;
  }

  /** The tile under a pointer position (CSS px relative to the canvas), or null off the map. */
  screenToTile(state: GameState, x: number, y: number): Pos | null {
    const p = { x: Math.floor((x - this.camX) / this.tile), y: Math.floor((y - this.camY) / this.tile) };
    return tileAt(state.map, p) === null ? null : p;
  }

  /** Centre of a tile in CSS px relative to the canvas (used by automated checks). */
  tileToScreen(p: Pos): { x: number; y: number } {
    return { x: this.camX + (p.x + 0.5) * this.tile, y: this.camY + (p.y + 0.5) * this.tile };
  }

  draw(state: GameState, now: number, preview: Preview): void {
    this.layout(state, now);
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.translate(this.camX, this.camY);

    this.drawMap(state);

    // Remaining route while walking.
    if (state.route.length > 0) this.drawPath(state.route, 0.35);

    // Hover preview: the path as dots, or a red dot where the party can't go.
    if (preview.hover) {
      if (preview.path === null) this.drawDot(preview.hover, COLORS.unreachable, 1);
      else this.drawPath(preview.path, 0.9);
    }

    const leadId = state.party[0];
    for (const u of state.units) this.drawUnit(u, this.displayPos(u, now), u.id === leadId);
  }

  // Fit the map when it fits; otherwise follow the leader.
  private layout(state: GameState, now: number): void {
    const { width: mw, height: mh } = state.map;
    this.tile = Math.max(MIN_TILE, Math.min(MAX_TILE, Math.floor(Math.min(this.cssW / mw, this.cssH / mh))));
    const worldW = mw * this.tile;
    const worldH = mh * this.tile;
    const lp = this.displayPos(leader(state), now);
    const follow = (world: number, view: number, focus: number): number =>
      world <= view ? (view - world) / 2 : Math.min(0, Math.max(view - world, view / 2 - (focus + 0.5) * this.tile));
    this.camX = Math.round(follow(worldW, this.cssW, lp.x));
    this.camY = Math.round(follow(worldH, this.cssH, lp.y));
  }

  private displayPos(u: Unit, now: number): Pos {
    const a = this.anims.get(u.id);
    if (!a) return u.pos;
    const k = a.duration <= 0 ? 1 : Math.min(1, (now - a.start) / a.duration);
    if (k >= 1) {
      this.anims.delete(u.id);
      return a.to;
    }
    return { x: a.from.x + (a.to.x - a.from.x) * k, y: a.from.y + (a.to.y - a.from.y) * k };
  }

  private drawMap(state: GameState): void {
    const { ctx, tile: t } = this;
    const { width, height } = state.map;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const kind = tileAt(state.map, { x, y });
        const px = x * t, py = y * t;
        if (kind === "wall") {
          ctx.fillStyle = COLORS.wall;
          ctx.fillRect(px, py, t, t);
          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(px, py, t, Math.max(2, Math.round(t * 0.12)));
          continue;
        }
        ctx.fillStyle = COLORS.floor;
        ctx.fillRect(px, py, t, t);
        ctx.strokeStyle = COLORS.gridLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
        if (kind === "low") {
          const inset = Math.round(t * 0.18);
          ctx.fillStyle = COLORS.low;
          ctx.fillRect(px + inset, py + inset, t - 2 * inset, t - 2 * inset);
        }
      }
    }
  }

  private drawPath(path: readonly Pos[], alpha: number): void {
    for (const p of path) this.drawDot(p, COLORS.path, alpha);
  }

  private drawDot(p: Pos, color: string, alpha: number): void {
    const { ctx, tile: t } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc((p.x + 0.5) * t, (p.y + 0.5) * t, Math.max(2, t * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawUnit(u: Unit, at: Pos, isLeader: boolean): void {
    const { ctx, tile: t } = this;
    const cx = (at.x + 0.5) * t, cy = (at.y + 0.5) * t;
    ctx.fillStyle = u.faction === "party" ? COLORS.party : COLORS.hostile;
    ctx.beginPath();
    if (u.kind === "dog") {
      const r = t * 0.36; // diamond: animals read differently from people at a glance
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
      ctx.closePath();
    } else {
      ctx.arc(cx, cy, t * 0.36, 0, Math.PI * 2);
    }
    ctx.fill();
    if (isLeader) {
      ctx.strokeStyle = COLORS.leaderRing;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.label;
    ctx.font = `bold ${Math.round(t * 0.4)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(u.name.charAt(0).toUpperCase(), cx, cy + 1);
  }
}
