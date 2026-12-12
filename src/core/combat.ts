import { DIRS, isAdjacent, type Pos } from "./grid";
import { hasLineOfSight } from "./los";
import { canStep, findPath, pathCost, stepCost } from "./path";
import { MAX_AP, SIGHT_RANGE } from "./rules";
import { unitAt, unitById, type CombatState, type GameState, type Unit } from "./state";

// Turn-based combat on the exploration map (spec: Combat). Turns go by side; every unit
// spends action points (AP) to move. Attacks come in step 3.

/** Whether `viewer` can see `target`: within sight range and no wall between them. */
export function canSee(state: GameState, viewer: Unit, target: Unit): boolean {
  const dx = viewer.pos.x - target.pos.x, dy = viewer.pos.y - target.pos.y;
  return dx * dx + dy * dy <= SIGHT_RANGE * SIGHT_RANGE && hasLineOfSight(state.map, viewer.pos, target.pos);
}

/** Whether any hostile can see any party member. */
export function spotted(state: GameState): boolean {
  const party = state.units.filter((u) => u.faction === "party");
  return state.units.some((h) => h.faction === "hostile" && party.some((p) => canSee(state, h, p)));
}

/** Everyone fights from where they stand; the party moves first. */
export function startCombat(state: GameState): GameState {
  return { ...state, destination: null, route: [], combat: freshRound(state, 1) };
}

function freshRound(state: GameState, round: number): CombatState {
  const ap: Record<string, number> = {};
  for (const u of state.units) ap[u.id] = MAX_AP;
  return { side: "party", round, ap, acted: [] };
}

export function apOf(state: GameState, unitId: string): number {
  return state.combat?.ap[unitId] ?? 0;
}

/** Any other unit blocks movement in combat, friend or foe. */
function blockedFor(state: GameState, unitId: string): (p: Pos) => boolean {
  return (p) => {
    const u = unitAt(state, p);
    return u !== undefined && u.id !== unitId;
  };
}

/** The path a unit would take to `to` in combat, or null when it can't get there at all. */
export function combatPath(state: GameState, unitId: string, to: Pos): Pos[] | null {
  const u = unitById(state, unitId);
  if (!u) return null;
  return findPath(state.map, u.pos, to, blockedFor(state, unitId));
}

/** The party moves one unit along a path it can afford. Anything invalid is ignored. */
export function moveUnit(state: GameState, unitId: string, to: Pos): GameState {
  const c = state.combat;
  const u = unitById(state, unitId);
  if (!c || c.side !== "party" || !u || u.faction !== "party") return state;
  const path = combatPath(state, unitId, to);
  if (path === null || path.length === 0) return state;
  const cost = pathCost(u.pos, path);
  if (cost > apOf(state, unitId)) return state;
  return placeUnit(state, unitId, to, cost);
}

function placeUnit(state: GameState, unitId: string, to: Pos, cost: number): GameState {
  const c = state.combat!;
  return {
    ...state,
    units: state.units.map((u) => (u.id === unitId ? { ...u, pos: to } : u)),
    combat: { ...c, ap: { ...c.ap, [unitId]: (c.ap[unitId] ?? 0) - cost } },
  };
}

/** Something a unit could do right now. Grows as combat does (attacks, items, ...). */
export type CombatOption = "move";

/**
 * What the unit can still do this turn with the AP it has left. Empty means it is done:
 * the UI moves on to the next unit, and ends the turn when no party unit can act.
 * Every new combat action must be added here, or units will be skipped while they still
 * have something useful to do.
 */
export function combatOptions(state: GameState, unitId: string): CombatOption[] {
  const u = unitById(state, unitId);
  if (!state.combat || !u) return [];
  const ap = apOf(state, unitId);
  const options: CombatOption[] = [];
  const blocked = blockedFor(state, unitId);
  const canMove = DIRS.some((d) => {
    const p = { x: u.pos.x + d.x, y: u.pos.y + d.y };
    return canStep(state.map, u.pos, p) && !blocked(p) && stepCost(u.pos, p) <= ap;
  });
  if (canMove) options.push("move");
  return options;
}

export function canAct(state: GameState, unitId: string): boolean {
  return combatOptions(state, unitId).length > 0;
}

/** The party hands the turn to the hostiles. */
export function endTurn(state: GameState): GameState {
  const c = state.combat;
  if (!c || c.side !== "party") return state;
  return { ...state, combat: { ...c, side: "hostile", acted: [] } };
}

export interface EnemyMove {
  readonly unitId: string;
  /** Steps after the unit's current tile; empty when it stays put. */
  readonly path: readonly Pos[];
}

/**
 * What the next hostile to act will do, or null when every hostile has acted.
 * PLACEHOLDER behaviour (step 3 brings the real pack profile): walk towards the nearest
 * party member by path cost, as far as AP allows, and stop next to it.
 */
export function nextEnemyMove(state: GameState): EnemyMove | null {
  const c = state.combat;
  if (!c || c.side !== "hostile") return null;
  const dog = state.units.find((u) => u.faction === "hostile" && !c.acted.includes(u.id));
  if (!dog) return null;

  let best: Pos[] | null = null;
  let bestCost = Infinity;
  for (const target of state.units) {
    if (target.faction !== "party") continue;
    if (isAdjacent(dog.pos, target.pos)) return { unitId: dog.id, path: [] };
    const blocked = blockedFor(state, dog.id);
    const full = findPath(state.map, dog.pos, target.pos, (p) => blocked(p) && !(p.x === target.pos.x && p.y === target.pos.y));
    if (full === null) continue;
    const steps = full.slice(0, -1); // stop next to the target
    const cost = pathCost(dog.pos, steps);
    if (cost < bestCost) {
      best = steps;
      bestCost = cost;
    }
  }

  // Walk as far along it as this turn's AP allows.
  const path: Pos[] = [];
  let spent = 0;
  let prev = dog.pos;
  for (const p of best ?? []) {
    spent += stepCost(prev, p);
    if (spent > apOf(state, dog.id)) break;
    path.push(p);
    prev = p;
  }
  return { unitId: dog.id, path };
}

/**
 * The next hostile acts. When all have acted, a new round starts: everyone's AP refills
 * and it's the party's turn again.
 */
export function enemyAct(state: GameState): GameState {
  const c = state.combat;
  if (!c || c.side !== "hostile") return state;
  const move = nextEnemyMove(state);
  if (move === null) return { ...state, combat: freshRound(state, c.round + 1) };
  const u = unitById(state, move.unitId)!;
  const moved = move.path.length === 0
    ? state
    : placeUnit(state, move.unitId, move.path[move.path.length - 1]!, pathCost(u.pos, move.path));
  return { ...moved, combat: { ...moved.combat!, acted: [...c.acted, move.unitId] } };
}
