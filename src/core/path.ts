import { DIRS, isDiagonalStep, type Pos } from "./grid";
import { isWalkable, type GridMap } from "./map";
import type { Rules } from "./rules";

/** The AP cost of a straight and a diagonal step (from `rules.movement`). */
export type StepCosts = Rules["movement"];

export function stepCost(costs: StepCosts, a: Pos, b: Pos): number {
  return isDiagonalStep(a, b) ? costs.diagonalCost : costs.straightCost;
}

export function pathCost(costs: StepCosts, from: Pos, path: readonly Pos[]): number {
  let cost = 0;
  let prev = from;
  for (const p of path) {
    cost += stepCost(costs, prev, p);
    prev = p;
  }
  return cost;
}

/**
 * Whether a single step from a to an adjacent tile b is allowed by the terrain.
 * A diagonal step may not cut a corner: both tiles it squeezes between must be walkable.
 */
export function canStep(map: GridMap, a: Pos, b: Pos): boolean {
  if (!isWalkable(map, b)) return false;
  if (!isDiagonalStep(a, b)) return true;
  return isWalkable(map, { x: b.x, y: a.y }) && isWalkable(map, { x: a.x, y: b.y });
}

/** Lower bound on the cost from a to b. Admissible for any costs, even a cheap diagonal. */
function octile(costs: StepCosts, a: Pos, b: Pos): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const straight = costs.straightCost;
  const diagonal = Math.min(costs.diagonalCost, 2 * straight);
  return straight * (Math.max(dx, dy) - Math.min(dx, dy)) + diagonal * Math.min(dx, dy);
}

/**
 * Cheapest path from `from` to `to` (A*, 8 directions). Returns the steps after `from`,
 * ending at `to`; `[]` when already there; null when unreachable.
 * `blocked` marks extra impassable tiles (e.g. other units); it is never asked about `from`.
 * `penalty` adds cost for entering a tile that is passable but best avoided.
 * Deterministic: ties break on estimate to goal, then discovery order.
 */
export function findPath(
  map: GridMap,
  costs: StepCosts,
  from: Pos,
  to: Pos,
  blocked: (p: Pos) => boolean = () => false,
  penalty: (p: Pos) => number = () => 0,
): Pos[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  if (!isWalkable(map, to) || blocked(to)) return null;

  const w = map.width;
  const size = w * map.height;
  const idx = (p: Pos): number => p.y * w + p.x;
  const g = new Array<number>(size).fill(Infinity);
  const cameFrom = new Array<number>(size).fill(-1);
  const closed = new Array<boolean>(size).fill(false);
  const seq = new Array<number>(size).fill(0);

  interface Open { readonly i: number; readonly f: number; readonly h: number; readonly s: number }
  const open: Open[] = [];
  let counter = 0;

  const start = idx(from);
  const goal = idx(to);
  g[start] = 0;
  open.push({ i: start, f: octile(costs, from, to), h: octile(costs, from, to), s: counter++ });

  while (open.length > 0) {
    // Maps are small: a linear scan keeps ordering explicit and deterministic.
    let best = 0;
    for (let k = 1; k < open.length; k++) {
      const a = open[k]!, b = open[best]!;
      if (a.f < b.f || (a.f === b.f && (a.h < b.h || (a.h === b.h && a.s < b.s)))) best = k;
    }
    const cur = open.splice(best, 1)[0]!;
    if (closed[cur.i]) continue;
    // Skip stale entries superseded by a cheaper route.
    if (cur.s !== seq[cur.i]) continue;
    closed[cur.i] = true;
    if (cur.i === goal) break;

    const cp: Pos = { x: cur.i % w, y: Math.floor(cur.i / w) };
    for (const d of DIRS) {
      const np: Pos = { x: cp.x + d.x, y: cp.y + d.y };
      if (!canStep(map, cp, np)) continue;
      const ni = idx(np);
      if (closed[ni] || blocked(np)) continue;
      const ng = g[cur.i]! + stepCost(costs, cp, np) + penalty(np);
      if (ng < g[ni]!) {
        g[ni] = ng;
        cameFrom[ni] = cur.i;
        const h = octile(costs, np, to);
        const s = counter++;
        seq[ni] = s;
        open.push({ i: ni, f: ng + h, h, s });
      }
    }
  }

  if (!closed[goal]) return null;
  const path: Pos[] = [];
  for (let i = goal; i !== start; i = cameFrom[i]!) {
    path.push({ x: i % w, y: Math.floor(i / w) });
  }
  return path.reverse();
}

/**
 * Every tile reachable from `from` for at most `budget` movement cost, with the cost to
 * reach it (Dijkstra). `from` itself is not included. Deterministic order.
 */
export function reachable(
  map: GridMap,
  costs: StepCosts,
  from: Pos,
  budget: number,
  blocked: (p: Pos) => boolean = () => false,
): { pos: Pos; cost: number }[] {
  const w = map.width;
  const best = new Map<number, number>([[from.y * w + from.x, 0]]);
  let frontier: Pos[] = [from];
  // Costs are small integers: relax in rounds until nothing improves.
  while (frontier.length > 0) {
    const next: Pos[] = [];
    for (const cp of frontier) {
      const c = best.get(cp.y * w + cp.x)!;
      for (const d of DIRS) {
        const np: Pos = { x: cp.x + d.x, y: cp.y + d.y };
        if (!canStep(map, cp, np) || blocked(np)) continue;
        const nc = c + stepCost(costs, cp, np);
        const ni = np.y * w + np.x;
        if (nc > budget || nc >= (best.get(ni) ?? Infinity)) continue;
        best.set(ni, nc);
        next.push(np);
      }
    }
    frontier = next;
  }
  const out: { pos: Pos; cost: number }[] = [];
  for (const [i, cost] of best) {
    const pos = { x: i % w, y: Math.floor(i / w) };
    if (pos.x === from.x && pos.y === from.y) continue;
    out.push({ pos, cost });
  }
  return out.sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);
}
