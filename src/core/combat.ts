import { assessAttack, distance } from "./attack";
import { DIRS, samePos, type Pos } from "./grid";
import { hasLineOfSight } from "./los";
import { canStep, findPath, pathCost, reachable, stepCost } from "./path";
import { KIND_DEFAULTS, SIGHT_RANGE, WEAPONS } from "./rules";
import { unitAt, unitById, type CombatEvent, type CombatState, type GameState, type Unit } from "./state";

// Turn-based combat on the exploration map (spec: Combat). Turns go by side; every unit
// spends action points (AP) to move and attack.

/** Whether something at `from` can see `target`: within sight range and no wall between. */
export function canSeeFrom(state: GameState, from: Pos, target: Pos): boolean {
  const dx = from.x - target.x, dy = from.y - target.y;
  return dx * dx + dy * dy <= SIGHT_RANGE * SIGHT_RANGE && hasLineOfSight(state.map, from, target);
}

export function canSee(state: GameState, viewer: Unit, target: Unit): boolean {
  return canSeeFrom(state, viewer.pos, target.pos);
}

const standing = (u: Unit): boolean => !u.down;
const partyUnits = (state: GameState): Unit[] => state.units.filter((u) => u.faction === "party");
const hostiles = (state: GameState): Unit[] => state.units.filter((u) => u.faction === "hostile");

/** Whether any hostile can see any party member. */
export function spotted(state: GameState): boolean {
  const party = partyUnits(state).filter(standing);
  return hostiles(state).some((h) => party.some((p) => canSee(state, h, p)));
}

/** Everyone fights from where they stand; the party moves first. */
export function startCombat(state: GameState): GameState {
  return { ...state, destination: null, route: [], combat: { ...freshRound(state, 1), gone: [] } };
}

function freshRound(state: GameState, round: number): Omit<CombatState, "gone"> {
  const ap: Record<string, number> = {};
  for (const u of state.units) ap[u.id] = maxApOf(u);
  return { side: "party", round, ap, acted: [] };
}

/** The AP a unit starts every round with. */
export function maxApOf(u: Unit): number {
  return KIND_DEFAULTS[u.kind].maxAp;
}

export function apOf(state: GameState, unitId: string): number {
  return state.combat?.ap[unitId] ?? 0;
}

/** Any other unit blocks movement in combat, friend or foe, standing or knocked out. */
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

function partyTurn(state: GameState, unitId: string): Unit | null {
  const c = state.combat;
  const u = unitById(state, unitId);
  if (!c || state.outcome || c.side !== "party" || !u || u.faction !== "party" || u.down) return null;
  return u;
}

/** The party moves one unit along a path it can afford. Anything invalid is ignored. */
export function moveUnit(state: GameState, unitId: string, to: Pos): GameState {
  const u = partyTurn(state, unitId);
  if (!u) return state;
  const path = combatPath(state, unitId, to);
  if (path === null || path.length === 0) return state;
  const cost = pathCost(u.pos, path);
  if (cost > apOf(state, unitId)) return state;
  return placeUnit(state, unitId, to, cost);
}

function placeUnit(state: GameState, unitId: string, to: Pos, cost: number): GameState {
  return spendAp({ ...state, units: state.units.map((u) => (u.id === unitId ? { ...u, pos: to } : u)) }, unitId, cost);
}

function spendAp(state: GameState, unitId: string, cost: number): GameState {
  const c = state.combat!;
  return { ...state, combat: { ...c, ap: { ...c.ap, [unitId]: (c.ap[unitId] ?? 0) - cost } } };
}

/** Whether `attacker` could attack `target` right now with the AP it has. */
export function canAttack(state: GameState, attacker: Unit, target: Unit): boolean {
  if (target.faction === attacker.faction || target.down || attacker.down) return false;
  if (apOf(state, attacker.id) < WEAPONS[attacker.weapon].apCost) return false;
  return assessAttack(state.map, attacker, target).blocker === null;
}

/** A party unit attacks a hostile. Anything invalid is ignored. */
export function attackUnit(state: GameState, attackerId: string, targetId: string): GameState {
  const a = partyTurn(state, attackerId);
  const t = unitById(state, targetId);
  if (!a || !t || !canAttack(state, a, t)) return state;
  const events: CombatEvent[] = [];
  const s = strike(state, a, t, events);
  return settle(s, events);
}

/** Resolves one attack: spends AP, applies damage, records the event. */
function strike(state: GameState, attacker: Unit, target: Unit, events: CombatEvent[]): GameState {
  const { weapon, hit } = assessAttack(state.map, attacker, target);
  let s = spendAp(state, attacker.id, weapon.apCost);
  const damage = hit ? weapon.damage : 0;
  const hp = Math.max(0, target.hp - damage);
  const down = hit && hp === 0;
  events.push({ type: "attack", attacker: attacker.id, target: target.id, at: target.pos, hit, damage, down });
  if (!down) {
    return { ...s, units: s.units.map((u) => (u.id === target.id ? { ...u, hp } : u)) };
  }
  if (target.faction === "party") {
    // Knocked out, not dead (spec: Knocked out, injuries and game over).
    return { ...s, units: s.units.map((u) => (u.id === target.id ? { ...u, hp: 0, down: true } : u)) };
  }
  s = removeHostile(s, target);
  return s;
}

function removeHostile(state: GameState, h: Unit): GameState {
  const c = state.combat!;
  return {
    ...state,
    units: state.units.filter((u) => u.id !== h.id),
    combat: { ...c, gone: [...c.gone, { id: h.id, pack: h.pack }] },
  };
}

/**
 * After anything that can end a fight: victory when no hostile is left (knocked-out party
 * members get up on 1 HP), defeat when the whole party is down.
 */
function settle(state: GameState, events: CombatEvent[]): GameState {
  if (!state.combat) return { ...state, events };
  if (partyUnits(state).every((u) => u.down)) {
    return { ...state, outcome: "defeat", events: [...events, { type: "defeat" }] };
  }
  if (hostiles(state).length === 0) {
    // PLACEHOLDER: lasting injuries for the knocked out come with the `knockout` milestone.
    const units = state.units.map((u) => (u.down ? { ...u, down: false, hp: 1 } : u));
    return { ...state, units, combat: null, events: [...events, { type: "victory" }] };
  }
  return { ...state, events };
}

/** Something a unit could do right now. Grows as combat does (items, ...). */
export type CombatOption = "move" | "attack";

/**
 * What the unit can still do this turn with the AP it has left. Empty means it is done:
 * the UI moves on to the next unit, and ends the turn when no party unit can act.
 * Every new combat action must be added here, or units will be skipped while they still
 * have something useful to do.
 */
export function combatOptions(state: GameState, unitId: string): CombatOption[] {
  const u = unitById(state, unitId);
  if (!state.combat || state.outcome || !u || u.down) return [];
  const ap = apOf(state, unitId);
  const options: CombatOption[] = [];
  const blocked = blockedFor(state, unitId);
  const canMove = DIRS.some((d) => {
    const p = { x: u.pos.x + d.x, y: u.pos.y + d.y };
    return canStep(state.map, u.pos, p) && !blocked(p) && stepCost(u.pos, p) <= ap;
  });
  if (canMove) options.push("move");
  if (state.units.some((t) => canAttack(state, u, t))) options.push("attack");
  return options;
}

export function canAct(state: GameState, unitId: string): boolean {
  return combatOptions(state, unitId).length > 0;
}

/** The party hands the turn to the hostiles. */
export function endTurn(state: GameState): GameState {
  const c = state.combat;
  if (!c || state.outcome || c.side !== "party") return state;
  return { ...state, combat: { ...c, side: "hostile", acted: [] } };
}

// ---------------------------------------------------------------------------------------
// Enemy behaviour

export interface EnemyMove {
  readonly unitId: string;
  /** Steps after the unit's current tile; empty when it stays put. */
  readonly path: readonly Pos[];
  /** Who it attacks after moving, once per entry. */
  readonly attacks: readonly string[];
  /** It is running away: if it ends out of the party's sight, it has fled. */
  readonly fleeing: boolean;
}

/** Whether the unit's pack has lost half its members or more: the rest scatter. */
export function packScatters(state: GameState, u: Unit): boolean {
  if (u.pack === null || !state.combat) return false;
  const alive = hostiles(state).filter((h) => h.pack === u.pack).length;
  const lost = state.combat.gone.filter((g) => g.pack === u.pack).length;
  return lost * 2 >= alive + lost && lost > 0;
}

/** Whether any standing party member can see `p`. */
function seenByParty(state: GameState, p: Pos): boolean {
  return partyUnits(state).some((u) => !u.down && canSeeFrom(state, u.pos, p));
}

/** Walks as far along `path` as `ap` allows. */
function affordable(from: Pos, path: readonly Pos[], ap: number): Pos[] {
  const out: Pos[] = [];
  let spent = 0;
  let prev = from;
  for (const p of path) {
    spent += stepCost(prev, p);
    if (spent > ap) break;
    out.push(p);
    prev = p;
  }
  return out;
}

/**
 * What the next hostile to act will do, or null when every hostile has acted.
 *
 * The `pack` profile (spec: Enemies):
 * - Goes for the weakest standing party member (lowest HP, then party order) it can reach,
 *   taking the cheapest free tile next to it, so successive dogs spread around the target.
 * - Bites as many times as its remaining AP allows once adjacent.
 * - When half the pack is gone, scatters: runs to the reachable tile furthest from the
 *   party, preferring one out of the party's sight.
 */
export function nextEnemyMove(state: GameState): EnemyMove | null {
  const c = state.combat;
  if (!c || state.outcome || c.side !== "hostile") return null;
  const dog = hostiles(state).find((u) => !c.acted.includes(u.id));
  if (!dog) return null;
  const ap = apOf(state, dog.id);
  return packScatters(state, dog) ? planFlee(state, dog, ap) : planHunt(state, dog, ap);
}

function planHunt(state: GameState, dog: Unit, ap: number): EnemyMove {
  const blocked = blockedFor(state, dog.id);
  const party = partyUnits(state);
  const targets = party
    .filter(standing)
    .sort((a, b) => a.hp - b.hp || state.party.indexOf(a.id) - state.party.indexOf(b.id));
  const bite = WEAPONS[dog.weapon];

  for (const target of targets) {
    // Already next to it: bite.
    if (assessAttack(state.map, dog, target).blocker === null) {
      return { unitId: dog.id, path: [], attacks: biteCount(ap, bite.apCost, target, bite.damage), fleeing: false };
    }
    // The cheapest free tile from which it could bite.
    let best: Pos[] | null = null;
    let bestCost = Infinity;
    for (const d of DIRS) {
      const spot = { x: target.pos.x + d.x, y: target.pos.y + d.y };
      if (blocked(spot) || !canStep(state.map, spot, target.pos)) continue;
      const path = findPath(state.map, dog.pos, spot, blocked);
      if (path === null) continue;
      const cost = pathCost(dog.pos, path);
      if (cost < bestCost) {
        best = path;
        bestCost = cost;
      }
    }
    if (best === null) continue; // can't get at this one; try the next weakest
    const path = affordable(dog.pos, best, ap);
    const arrived = path.length === best.length;
    const left = ap - pathCost(dog.pos, path);
    return {
      unitId: dog.id,
      path,
      attacks: arrived ? biteCount(left, bite.apCost, target, bite.damage) : [],
      fleeing: false,
    };
  }
  return { unitId: dog.id, path: [], attacks: [], fleeing: false };
}

/** Bites on `target` that the AP pays for, stopping once it would be down. */
function biteCount(ap: number, cost: number, target: Unit, damage: number): string[] {
  const out: string[] = [];
  let hp = target.hp;
  for (let left = ap; left >= cost && hp > 0; left -= cost) {
    out.push(target.id);
    hp -= damage; // melee always hits (placeholder rule)
  }
  return out;
}

function planFlee(state: GameState, dog: Unit, ap: number): EnemyMove {
  const blocked = blockedFor(state, dog.id);
  const party = partyUnits(state).filter(standing);
  const options = [{ pos: dog.pos, cost: 0 }, ...reachable(state.map, dog.pos, ap, blocked)];
  const away = (p: Pos): number => Math.min(...party.map((u) => distance(u.pos, p)));
  let best = options[0]!;
  let bestKey: [number, number, number] = [-1, -1, 0];
  for (const o of options) {
    const key: [number, number, number] = [seenByParty(state, o.pos) ? 0 : 1, away(o.pos), -o.cost];
    if (key[0] > bestKey[0] || (key[0] === bestKey[0] && (key[1] > bestKey[1] || (key[1] === bestKey[1] && key[2] > bestKey[2])))) {
      best = o;
      bestKey = key;
    }
  }
  const path = samePos(best.pos, dog.pos) ? [] : (findPath(state.map, dog.pos, best.pos, blocked) ?? []);
  return { unitId: dog.id, path, attacks: [], fleeing: true };
}

/**
 * The next hostile acts. When all have acted, a new round starts: everyone's AP refills
 * and it's the party's turn again.
 */
export function enemyAct(state: GameState): GameState {
  const c = state.combat;
  if (!c || state.outcome || c.side !== "hostile") return state;
  const move = nextEnemyMove(state);
  if (move === null) return { ...state, combat: { ...freshRound(state, c.round + 1), gone: c.gone } };

  const self = unitById(state, move.unitId)!;
  let s = move.path.length === 0
    ? state
    : placeUnit(state, self.id, move.path[move.path.length - 1]!, pathCost(self.pos, move.path));
  s = { ...s, combat: { ...s.combat!, acted: [...c.acted, self.id] } };
  const events: CombatEvent[] = [];

  for (const targetId of move.attacks) {
    const me = unitById(s, self.id)!;
    const target = unitById(s, targetId);
    if (!target || !canAttack(s, me, target)) break;
    s = strike(s, me, target, events);
  }
  const me = unitById(s, self.id)!;
  if (move.fleeing && !seenByParty(s, me.pos)) {
    events.push({ type: "fled", unit: me.id, at: me.pos });
    s = removeHostile(s, me);
  }
  return settle(s, events);
}
