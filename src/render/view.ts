// The only module that knows about screen coordinates: drawing, the camera, and
// turning a pointer position into a tile. Game rules never import from here.
//
// The view is flat top-down with solid-colour placeholders (spec: Presentation and input).

import type { Pos } from "../core/grid";
import { tileAt } from "../core/map";
import { MAX_AP } from "../core/rules";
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
  reach: "rgba(78, 161, 255, 0.16)",
  selected: "#ffd479",
  apFull: "#ffd479",
  apEmpty: "rgba(255, 255, 255, 0.18)",
  costText: "#ffd479",
  costShadow: "rgba(0, 0, 0, 0.8)",
} as const;

/** Walking speed on screen, the same for every unit: ms per tile of distance. */
export const WALK_MS_PER_TILE = 200;

/** How long walking from a to b takes on screen (straight-line distance, constant speed). */
export function walkDuration(a: Pos, b: Pos): number {
  return Math.hypot(b.x - a.x, b.y - a.y) * WALK_MS_PER_TILE;
}

const MIN_TILE = 24; // CSS px; below this, the camera scrolls instead of shrinking
const MAX_TILE = 56;

/** A walk along a polyline of tile positions at constant speed. */
interface Anim {
  readonly points: readonly Pos[]; // first is where the walk starts (may be fractional)
  readonly start: number;
  readonly duration: number;
}

export interface Preview {
  /** Hovered tile, if any. */
  readonly hover: Pos | null;
  /** Path to `hover` (party route, or the selected unit's path in combat); null when unreachable. */
  readonly path: readonly Pos[] | null;
  /** Combat only: what that path costs in AP, and whether the selected unit can afford it. */
  readonly cost: number | null;
  readonly affordable: boolean;
  /** Combat only: the selected unit, and the tiles it can still reach this turn. */
  readonly selected: string | null;
  readonly reach: readonly Pos[];
}

export const NO_PREVIEW: Preview = { hover: null, path: null, cost: null, affordable: false, selected: null, reach: [] };

function polylineLength(points: readonly Pos[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

export class View {
  private readonly ctx: CanvasRenderingContext2D;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private tile = MIN_TILE;
  private camX = 0; // CSS px offset of tile (0, 0)'s top-left corner
  private camY = 0;
  /** Set once the player pans by hand; the camera then stays put until `followLeader`. */
  private manual: { x: number; y: number } | null = null;
  private worldW = 0;
  private worldH = 0;
  /** Screen space at the bottom kept clear for on-screen controls, in CSS px. */
  private bottomInset = 0;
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
   * mid-step simply carries on instead of jumping. `paths` gives the tiles a unit walked
   * through (ending on its new tile), so a multi-tile move follows the path instead of
   * gliding through walls.
   */
  sync(state: GameState, now: number, paths?: ReadonlyMap<string, readonly Pos[]>): void {
    for (const u of state.units) {
      const prev = this.shown.get(u.id);
      if (prev && (prev.x !== u.pos.x || prev.y !== u.pos.y)) {
        // Start from where the unit is drawn: mid-step if it is still animating, otherwise the
        // tile it was last drawn on (never its new tile, or there'd be nothing to animate).
        const from = this.anims.has(u.id) ? this.displayPos(u, now) : prev;
        const path = paths?.get(u.id);
        const last = path?.[path.length - 1];
        const via = path && last && last.x === u.pos.x && last.y === u.pos.y ? path : [u.pos];
        const points = [from, ...via];
        this.anims.set(u.id, { points, start: now, duration: polylineLength(points) * WALK_MS_PER_TILE });
      }
      this.shown.set(u.id, u.pos);
    }
  }

  /** When every running animation will have finished. */
  animationsEnd(): number {
    let end = 0;
    for (const a of this.anims.values()) end = Math.max(end, a.start + a.duration);
    return end;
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
    const t = this.tile;

    // Combat: tint the tiles the selected unit can still reach this turn.
    if (preview.reach.length > 0) {
      ctx.fillStyle = COLORS.reach;
      for (const p of preview.reach) ctx.fillRect(p.x * t, p.y * t, t, t);
    }

    // Remaining route while walking.
    if (state.route.length > 0) this.drawPath(state.route, 0.35, COLORS.path);

    // Hover preview: the path as dots (red when it costs more AP than the unit has),
    // or a red dot where it can't go at all.
    if (preview.hover) {
      if (preview.path === null) {
        this.drawDot(preview.hover, COLORS.unreachable, 1);
      } else {
        const tooFar = preview.cost !== null && !preview.affordable;
        this.drawPath(preview.path, 0.9, tooFar ? COLORS.unreachable : COLORS.path);
      }
    }

    const leadId = state.party[0];
    for (const u of state.units) {
      const at = this.displayPos(u, now);
      this.drawUnit(u, at, u.id === leadId, u.id === preview.selected);
      if (state.combat && u.faction === "party") this.drawAp(at, state.combat.ap[u.id] ?? 0);
    }

    // AP cost label over the hovered tile.
    if (preview.hover && preview.path && preview.path.length > 0 && preview.cost !== null) {
      this.drawLabel(preview.hover, `${preview.cost} AP`, preview.affordable ? COLORS.costText : COLORS.unreachable);
    }
  }

  /**
   * Fit the map when it fits. Otherwise the camera follows the leader, unless the player has
   * panned by hand, in which case it stays where they left it.
   */
  private layout(state: GameState, now: number): void {
    const { width: mw, height: mh } = state.map;
    this.tile = Math.max(MIN_TILE, Math.min(MAX_TILE, Math.floor(Math.min(this.cssW / mw, this.cssH / mh))));
    this.worldW = mw * this.tile;
    this.worldH = mh * this.tile;
    const lp = this.displayPos(leader(state), now);
    const follow = (world: number, view: number, focus: number): number =>
      world <= view ? (view - world) / 2 : this.clampCam(view / 2 - (focus + 0.5) * this.tile, world, view);
    const fx = follow(this.worldW, this.cssW, lp.x);
    const fy = follow(this.worldH, this.viewH, lp.y);
    if (this.manual) {
      // Panned by hand: keep it on the map (the map or window may have changed size).
      this.manual = {
        x: this.worldW <= this.cssW ? fx : this.clampCam(this.manual.x, this.worldW, this.cssW),
        y: this.worldH <= this.viewH ? fy : this.clampCam(this.manual.y, this.worldH, this.viewH),
      };
      this.camX = Math.round(this.manual.x);
      this.camY = Math.round(this.manual.y);
    } else {
      this.camX = Math.round(fx);
      this.camY = Math.round(fy);
    }
  }

  /** Height the map is laid out in: the window minus the space kept for controls. */
  private get viewH(): number {
    return Math.max(this.tile, this.cssH - this.bottomInset);
  }

  /** Keeps `px` CSS px at the bottom of the screen clear of the map where possible. */
  setBottomInset(px: number): void {
    this.bottomInset = px;
  }

  private clampCam(cam: number, world: number, view: number): number {
    return Math.min(0, Math.max(view - world, cam));
  }

  /** Which ways the camera can still pan, given the map and window size. */
  panRoom(): { left: boolean; right: boolean; up: boolean; down: boolean } {
    return {
      left: this.worldW > this.cssW && this.camX < 0,
      right: this.worldW > this.cssW && this.camX > this.cssW - this.worldW,
      up: this.worldH > this.viewH && this.camY < 0,
      down: this.worldH > this.viewH && this.camY > this.viewH - this.worldH,
    };
  }

  /** Whether the map is bigger than the window in either direction. */
  mapOverflows(): boolean {
    return this.worldW > this.cssW || this.worldH > this.cssH;
  }

  /** Pans the view by (dx, dy) tiles; positive x shows more of the map to the right. */
  pan(dx: number, dy: number): void {
    const base = this.manual ?? { x: this.camX, y: this.camY };
    this.manual = { x: base.x - dx * this.tile, y: base.y - dy * this.tile };
  }

  /** Back to following the leader. */
  followLeader(): void {
    this.manual = null;
  }

  get following(): boolean {
    return this.manual === null;
  }

  private displayPos(u: Unit, now: number): Pos {
    const a = this.anims.get(u.id);
    if (!a) return u.pos;
    const end = a.points[a.points.length - 1]!;
    const elapsed = now - a.start;
    if (a.duration <= 0 || elapsed >= a.duration) {
      this.anims.delete(u.id);
      return end;
    }
    // Walk the polyline at constant speed.
    let dist = Math.max(0, elapsed) / WALK_MS_PER_TILE;
    for (let i = 1; i < a.points.length; i++) {
      const p = a.points[i - 1]!, q = a.points[i]!;
      const seg = Math.hypot(q.x - p.x, q.y - p.y);
      if (dist <= seg) {
        const k = seg === 0 ? 1 : dist / seg;
        return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
      }
      dist -= seg;
    }
    return end;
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

  private drawPath(path: readonly Pos[], alpha: number, color: string): void {
    for (const p of path) this.drawDot(p, color, alpha);
  }

  /** AP left as a row of pips under a party unit (one pip per straight step). */
  private drawAp(at: Pos, ap: number): void {
    const { ctx, tile: t } = this;
    const pips = Math.ceil(MAX_AP / 2);
    const full = Math.floor(ap / 2);
    const half = ap % 2 === 1;
    const size = Math.max(3, Math.round(t * 0.11));
    const gap = Math.max(1, Math.round(size * 0.4));
    const width = pips * size + (pips - 1) * gap;
    const x0 = (at.x + 0.5) * t - width / 2;
    const y0 = (at.y + 1) * t - size - 1;
    for (let i = 0; i < pips; i++) {
      const x = x0 + i * (size + gap);
      ctx.fillStyle = COLORS.apEmpty;
      ctx.fillRect(x, y0, size, size);
      if (i < full || (i === full && half)) {
        ctx.fillStyle = COLORS.apFull;
        ctx.fillRect(x, y0, i < full ? size : size / 2, size);
      }
    }
  }

  private drawLabel(p: Pos, text: string, color: string): void {
    const { ctx, tile: t } = this;
    ctx.font = `bold ${Math.round(t * 0.36)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const x = (p.x + 0.5) * t, y = p.y * t - 2;
    ctx.fillStyle = COLORS.costShadow;
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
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

  private drawUnit(u: Unit, at: Pos, isLeader: boolean, isSelected: boolean): void {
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
    if (isSelected) {
      ctx.strokeStyle = COLORS.selected;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 0.46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.label;
    ctx.font = `bold ${Math.round(t * 0.4)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(u.name.charAt(0).toUpperCase(), cx, cy + 1);
  }
}
