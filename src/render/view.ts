// The only module that knows about screen coordinates: drawing, the camera, and
// turning a pointer position into a tile. Game rules never import from here.
//
// The view is flat top-down with solid-colour placeholders (spec: Presentation and input).

import type { Rating } from "../core/attack";
import type { Pos } from "../core/grid";
import { tileAt } from "../core/map";
import type { Weapon } from "../core/rules";
import { leader, type CombatEvent, type Condition, type GameState, type Unit } from "../core/state";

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
  clear: "#6fd08c",
  risky: "#ffd479",
  long: "#ff5a5a",
  blocked: "#ff5a5a",
  hpBack: "rgba(0, 0, 0, 0.6)",
  down: "#5b6168",
  subdued: "#7a4a3a",
  flag: "#f2f2f2",
  reload: "#ffd479",
  damage: "#ffffff",
  miss: "#b8bec5",
  tracer: "rgba(255, 255, 255, 0.85)",
} as const;

/** How the odds of an attack read on screen; "blocked" when it can't be made at all. */
export type Tone = Rating | "blocked";

const RATING_TEXT: Readonly<Record<Rating, string>> = { clear: "Clear shot", risky: "Risky", long: "Long shot" };

/** Floating texts: how long they rise and fade, and the gap between hits in a row. */
const FLOAT_MS = 900;
const HIT_GAP_MS = 350;
/** How long the line from attacker to target flashes. */
const TRACER_MS = 180;
/** How long a dead or fled unit takes to fade out. */
const FADE_MS = 450;

const MIN_TILE = 24; // CSS px; below this, the camera scrolls instead of shrinking
const MAX_TILE = 56;

/** A walk along a polyline of tile positions at constant speed. */
interface Anim {
  readonly points: readonly Pos[]; // first is where the walk starts (may be fractional)
  readonly start: number;
  readonly duration: number;
  /** The walking speed it started with (a speed change applies to the next walk). */
  readonly msPerTile: number;
}

/** Hovering a hostile in combat: what attacking it would be like. */
export interface AttackPreview {
  readonly attacker: string;
  readonly target: string;
  /** The rating, or blocked with why ("Out of range"). */
  readonly tone: Tone;
  readonly text: string;
  readonly modifiers: readonly string[];
  readonly cost: number;
  readonly affordable: boolean;
}

/** A rating shown on a hostile: the odds of shooting it from the hovered (or current) tile. */
export interface OddsBadge {
  readonly target: string;
  readonly tone: Rating;
  /** Whether the shot could still be paid for from there this turn. */
  readonly affordable: boolean;
}

export function attackText(tone: Tone, blocker: string | null, weapon: Weapon): string {
  if (tone === "blocked") {
    if (blocker === "empty") return "Empty: reload (R)";
    return blocker === "out-of-range" ? (weapon.melee ? "Out of reach" : "Out of range") : "No line of sight";
  }
  return weapon.melee ? "Melee" : RATING_TEXT[tone];
}

/** Text rising from a tile after something happened there. */
interface Float {
  readonly at: Pos;
  readonly text: string;
  readonly color: string;
  readonly start: number;
  /** The hit's damage and target, so HP bars only drop when the hit plays. */
  readonly target: string | null;
  readonly damage: number;
  /** Draw a line from the attacker as the hit plays. */
  readonly from: string | null;
}

/** A unit that left the game (killed or fled), drawn until it fades out. */
interface Ghost {
  readonly unit: Unit;
  fadeFrom: number;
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
  /** Combat only: hovering a hostile. */
  readonly attack: AttackPreview | null;
  /** Combat only: the odds against each hostile from the hovered tile (or where the unit stands). */
  readonly odds: readonly OddsBadge[];
}

export const NO_PREVIEW: Preview = {
  hover: null, path: null, cost: null, affordable: false, selected: null, reach: [], attack: null, odds: [],
};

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
  /** Screen space at the bottom kept clear for on-screen controls, in CSS px, by who asked. */
  private readonly insets = new Map<string, number>();
  private readonly anims = new Map<string, Anim>();
  private readonly shown = new Map<string, Pos>(); // last tile each unit was seen on
  private readonly lastUnits = new Map<string, Unit>();
  private readonly ghosts = new Map<string, Ghost>();
  private floats: Float[] = [];

  /** Walking speed on screen, the same for every unit: ms per tile of distance (tunable). */
  walkMsPerTile = 200;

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
    const present = new Set<string>();
    for (const u of state.units) {
      present.add(u.id);
      this.animateTo(u, u.pos, now, paths);
      this.lastUnits.set(u.id, u);
    }
    // Units that left the game stay on screen as ghosts: a fleeing dog runs off first.
    for (const [id, u] of this.lastUnits) {
      if (present.has(id)) continue;
      const path = paths?.get(id);
      const end = path?.[path.length - 1] ?? u.pos;
      this.animateTo(u, end, now, paths);
      const anim = this.anims.get(id);
      this.ghosts.set(id, { unit: { ...u, pos: end }, fadeFrom: anim ? anim.start + anim.duration : now });
      this.lastUnits.delete(id);
    }
  }

  private animateTo(u: Unit, to: Pos, now: number, paths?: ReadonlyMap<string, readonly Pos[]>): void {
    const prev = this.shown.get(u.id);
    if (prev && (prev.x !== to.x || prev.y !== to.y)) {
      // Start from where the unit is drawn: mid-step if it is still animating, otherwise the
      // tile it was last drawn on (never its new tile, or there'd be nothing to animate).
      const from = this.anims.has(u.id) ? this.displayPos({ ...u, pos: prev }, now) : prev;
      const path = paths?.get(u.id);
      const last = path?.[path.length - 1];
      const via = path && last && last.x === to.x && last.y === to.y ? path : [to];
      const points = [from, ...via];
      this.anims.set(u.id, { points, start: now, duration: polylineLength(points) * this.walkMsPerTile, msPerTile: this.walkMsPerTile });
    }
    this.shown.set(u.id, to);
  }

  /**
   * Shows what an action did, once the moves it caused have played out: hits and misses
   * rise from their targets one after another (with what they did: "Down", "Subdued",
   * "Surrenders"), reloads say so, a dog that fled says so. Call after `sync`.
   */
  play(state: GameState, events: readonly CombatEvent[], now: number): void {
    let at = Math.max(now, this.movesEnd());
    const note = (pos: Pos, text: string, color: string, start: number): void => {
      this.floats.push({ at: pos, text, color, start, target: null, damage: 0, from: null });
    };
    for (const e of events) {
      if (e.type === "attack") {
        const text = e.hit ? `−${e.damage}` : "Miss";
        this.floats.push({
          at: e.at, text, color: e.hit ? COLORS.damage : COLORS.miss, start: at,
          target: e.target, damage: e.damage, from: e.attacker,
        });
        const ghost = this.ghosts.get(e.target);
        if (e.effect === "killed" && ghost) ghost.fadeFrom = at + TRACER_MS;
        if (e.effect === "knocked-out") note(e.at, "Down", COLORS.long, at + 250);
        if (e.effect === "subdued") note(e.at, "Subdued", COLORS.miss, at + 250);
        if (e.effect === "surrendered") note(e.at, "Surrenders", COLORS.flag, at + 250);
        at += HIT_GAP_MS;
      } else if (e.type === "reload") {
        const u = state.units.find((x) => x.id === e.unit);
        if (u) note(u.pos, "Reload", COLORS.reload, at);
        at += HIT_GAP_MS;
      } else if (e.type === "heal") {
        const t = state.units.find((x) => x.id === e.target);
        if (t) note(t.pos, `+${e.amount}`, COLORS.clear, at);
        at += HIT_GAP_MS;
      } else if (e.type === "fled") {
        const ghost = this.ghosts.get(e.unit);
        const when = ghost ? ghost.fadeFrom : at;
        this.floats.push({ at: e.at, text: "Fled", color: COLORS.miss, start: when, target: null, damage: 0, from: null });
      }
    }
  }

  private movesEnd(): number {
    let end = 0;
    for (const a of this.anims.values()) end = Math.max(end, a.start + a.duration);
    return end;
  }

  /** When everything already set going (walks, hits, fades) will have played out. */
  /** How long walking from a to b takes on screen (straight-line distance, constant speed). */
  walkDuration(a: Pos, b: Pos): number {
    return Math.hypot(b.x - a.x, b.y - a.y) * this.walkMsPerTile;
  }

  animationsEnd(): number {
    let end = this.movesEnd();
    for (const f of this.floats) end = Math.max(end, f.start + HIT_GAP_MS);
    for (const g of this.ghosts.values()) end = Math.max(end, g.fadeFrom + FADE_MS);
    return end;
  }

  /** Where a unit is drawn right now, in (possibly fractional) tile coordinates. */
  drawnPos(u: Unit, now: number): Pos {
    return this.displayPos(u, now);
  }

  /** Whether anything is still playing out on screen. */
  animating(now: number): boolean {
    return now < this.animationsEnd();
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
    if (preview.hover && !preview.attack) {
      if (preview.path === null) {
        this.drawDot(preview.hover, COLORS.unreachable, 1);
      } else {
        const tooFar = preview.cost !== null && !preview.affordable;
        this.drawPath(preview.path, 0.9, tooFar ? COLORS.unreachable : COLORS.path);
      }
    }

    const leadId = state.party[0];
    const fighting = state.combat !== null;
    // Units out of the fight underneath the standing ones.
    const shown = state.units.map((u) => ({ u, condition: this.shownCondition(u, now) }));
    shown.sort((a, b) => Number(b.condition !== "standing") - Number(a.condition !== "standing"));
    for (const { u, condition } of shown) {
      const at = this.displayPos(u, now);
      const hp = this.shownHp(u, now);
      this.drawUnit(u, at, u.id === leadId, u.id === preview.selected, condition);
      if ((fighting || hp < u.maxHp) && condition !== "subdued") this.drawHp(at, hp, u.maxHp, u.faction === "party");
      if (fighting && u.faction === "party" && condition === "standing") {
        this.drawAp(at, state.combat?.ap[u.id] ?? 0, u.maxAp);
      }
    }
    this.drawGhosts(now);

    for (const b of preview.odds) {
      const u = state.units.find((x) => x.id === b.target);
      if (u) this.drawBadge(this.displayPos(u, now), b.tone, b.affordable);
    }

    if (preview.attack) {
      this.drawAttackPreview(state, now, preview.attack);
    } else if (preview.hover && preview.path && preview.path.length > 0 && preview.cost !== null) {
      // AP cost label over the hovered tile.
      this.drawLabel(preview.hover, `${preview.cost} AP`, preview.affordable ? COLORS.costText : COLORS.unreachable);
    }

    this.drawFloats(state, now);
  }

  /** HP as drawn: a hit that hasn't played on screen yet hasn't happened yet. */
  private shownHp(u: Unit, now: number): number {
    let hp = u.hp;
    for (const f of this.floats) if (f.target === u.id && f.start > now) hp += f.damage;
    return Math.min(u.maxHp, hp);
  }

  /** Condition as drawn: still standing until the hit that changed it plays. */
  private shownCondition(u: Unit, now: number): Condition {
    if (u.condition === "standing") return u.condition;
    return this.floats.some((f) => f.target === u.id && f.start > now) ? "standing" : u.condition;
  }

  private drawGhosts(now: number): void {
    const { ctx } = this;
    for (const [id, g] of this.ghosts) {
      const fade = (now - g.fadeFrom) / FADE_MS;
      if (fade >= 1) {
        this.ghosts.delete(id);
        continue;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, 1 - fade));
      const at = this.displayPos(g.unit, now);
      this.drawUnit(g.unit, at, false, false, "standing");
      if (now < g.fadeFrom) this.drawHp(at, g.unit.hp, g.unit.maxHp, false);
      ctx.globalAlpha = 1;
    }
  }

  private drawFloats(state: GameState, now: number): void {
    const { ctx, tile: t } = this;
    this.floats = this.floats.filter((f) => now < f.start + FLOAT_MS);
    for (const f of this.floats) {
      const age = now - f.start;
      if (age < 0) continue;
      if (f.from !== null && age < TRACER_MS) {
        const src = state.units.find((u) => u.id === f.from) ?? this.ghosts.get(f.from)?.unit;
        if (src) {
          const a = this.displayPos(src, now);
          ctx.strokeStyle = COLORS.tracer;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo((a.x + 0.5) * t, (a.y + 0.5) * t);
          ctx.lineTo((f.at.x + 0.5) * t, (f.at.y + 0.5) * t);
          ctx.stroke();
        }
      }
      const k = age / FLOAT_MS;
      ctx.globalAlpha = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
      this.drawText({ x: f.at.x, y: f.at.y - k * 0.7 }, f.text, f.color, 0.42);
      ctx.globalAlpha = 1;
    }
  }

  private drawAttackPreview(state: GameState, now: number, a: AttackPreview): void {
    const { ctx, tile: t } = this;
    const from = state.units.find((u) => u.id === a.attacker);
    const to = state.units.find((u) => u.id === a.target);
    if (!from || !to) return;
    const p = this.displayPos(from, now), q = this.displayPos(to, now);
    const color = a.affordable ? COLORS[a.tone] : COLORS.unreachable;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo((p.x + 0.5) * t, (p.y + 0.5) * t);
    ctx.lineTo((q.x + 0.5) * t, (q.y + 0.5) * t);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc((q.x + 0.5) * t, (q.y + 0.5) * t, t * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    const head = a.tone === "blocked" ? a.text : a.affordable ? `${a.text} · ${a.cost} AP` : `${a.text} · needs ${a.cost} AP`;
    this.drawText({ x: q.x, y: q.y - 0.62 }, head, color, 0.36);
    if (a.modifiers.length > 0) this.drawText({ x: q.x, y: q.y - 0.25 }, a.modifiers.join(" · "), COLORS.miss, 0.28);
  }

  /** The odds from the hovered tile: a filled dot if the shot is affordable from there, a ring if not. */
  private drawBadge(at: Pos, tone: Rating, affordable: boolean): void {
    const { ctx, tile: t } = this;
    const x = (at.x + 0.86) * t, y = (at.y + 0.14) * t, r = Math.max(3, t * 0.12);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.hpBack;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    if (affordable) {
      ctx.fillStyle = COLORS[tone];
      ctx.fill();
    } else {
      ctx.strokeStyle = COLORS[tone];
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawHp(at: Pos, hp: number, max: number, party: boolean): void {
    const { ctx, tile: t } = this;
    const w = Math.round(t * 0.7), h = Math.max(3, Math.round(t * 0.08));
    const x = Math.round((at.x + 0.5) * t - w / 2), y = Math.round(at.y * t + 2);
    ctx.fillStyle = COLORS.hpBack;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = party ? COLORS.clear : COLORS.hostile;
    ctx.fillRect(x, y, Math.round((w * Math.max(0, hp)) / max), h);
  }

  /**
   * Fit the map when it fits. Otherwise the camera follows the leader, unless the player has
   * panned by hand, in which case it stays where they left it.
   */
  private layout(state: GameState, now: number): void {
    const { width: mw, height: mh } = state.map;
    const roomH = this.cssH - Math.max(0, ...this.insets.values());
    this.tile = Math.max(MIN_TILE, Math.min(MAX_TILE, Math.floor(Math.min(this.cssW / mw, roomH / mh))));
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
    return Math.max(this.tile, this.cssH - Math.max(0, ...this.insets.values()));
  }

  /**
   * Keeps `px` CSS px at the bottom of the screen clear of the map where possible. Each
   * `source` (the camera pad, the combat panel) sets its own; the largest wins.
   */
  setBottomInset(px: number, source: string): void {
    this.insets.set(source, px);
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
    let dist = Math.max(0, elapsed) / a.msPerTile;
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
  private drawAp(at: Pos, ap: number, max: number): void {
    const { ctx, tile: t } = this;
    const pips = Math.ceil(max / 2);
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
    this.drawText({ x: p.x, y: p.y - 0.06 }, text, color, 0.36);
  }

  /** Shadowed text centred on a tile's column, its baseline at tile row `p.y` (fractional). */
  private drawText(p: Pos, text: string, color: string, size: number): void {
    const { ctx, tile: t } = this;
    ctx.font = `bold ${Math.max(10, Math.round(t * size))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const x = (p.x + 0.5) * t, y = p.y * t;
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

  private drawUnit(u: Unit, at: Pos, isLeader: boolean, isSelected: boolean, condition: Condition): void {
    const { ctx, tile: t } = this;
    const cx = (at.x + 0.5) * t, cy = (at.y + 0.5) * t;
    if (condition === "surrendered") {
      // Hands up: faded, with a white flag.
      ctx.globalAlpha = 0.5;
      this.drawUnit(u, at, false, false, "standing");
      ctx.globalAlpha = 1;
      const fx = cx + t * 0.22, fy = cy - t * 0.42;
      ctx.strokeStyle = COLORS.flag;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + t * 0.4);
      ctx.stroke();
      ctx.fillStyle = COLORS.flag;
      ctx.fillRect(fx, fy, t * 0.22, t * 0.14);
      return;
    }
    if (condition === "down" || condition === "subdued") {
      // Knocked out or subdued: lying flat, with an X.
      ctx.fillStyle = condition === "down" ? COLORS.down : COLORS.subdued;
      ctx.beginPath();
      ctx.ellipse(cx, cy + t * 0.08, t * 0.38, t * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.label;
      ctx.lineWidth = 2;
      const r = t * 0.12;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + t * 0.08 - r); ctx.lineTo(cx + r, cy + t * 0.08 + r);
      ctx.moveTo(cx + r, cy + t * 0.08 - r); ctx.lineTo(cx - r, cy + t * 0.08 + r);
      ctx.stroke();
      return;
    }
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
