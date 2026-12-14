import { assessAttack, distance, weaponsOf } from "./attack";
import { addToPool, ammoItem, ammoSource, canHealSomeone, withSlot } from "./inventory";
import { DIRS, samePos, type Pos } from "./grid";
import { hasLineOfSight } from "./los";
import { canStep, findPath, pathCost, reachable, stepCost } from "./path";
import type { Weapon, WeaponId } from "./rules";
import {
  unitAt,
  unitById,
  type AttackEffect,
  type CombatEvent,
  type CombatState,
  type GameState,
  type Unit,
} from "./state";

// Turn-based combat on the exploration map (spec: Combat). Turns go by side; every unit
// spends action points (AP) to move, attack and reload.

/** Whether something at `from` can see `target`: within sight range and no wall between. */
export function canSeeFrom(state: GameState, from: Pos, target: Pos): boolean {
  const dx = from.x - target.x, dy = from.y - target.y;
  const range = state.rules.combat.sightRange;
  return dx * dx + dy * dy <= range * range && hasLineOfSight(state.map, from, target);
}

export function canSee(state: GameState, viewer: Unit, target: Unit): boolean {
  return canSeeFrom(state, viewer.pos, target.pos);
}

/** Still in the fight: not knocked out, subdued or surrendered. */
export const isStanding = (u: Unit): boolean => u.condition === "standing";
const partyUnits = (state: GameState): Unit[] => state.units.filter((u) => u.faction === "party");
/** Hostiles still fighting. */
const activeHostiles = (state: GameState): Unit[] =>
  state.units.filter((u) => u.faction === "hostile" && isStanding(u));

/** Whether any hostile still fighting can see any standing party member. */
export function spotted(state: GameState): boolean {
  const party = partyUnits(state).filter(isStanding);
  return activeHostiles(state).some((h) => party.some((p) => canSee(state, h, p)));
}

/** Everyone fights from where they stand; the party moves first. */
export function startCombat(state: GameState): GameState {
  return { ...state, destination: null, route: [], combat: { ...freshRound(state, 1), gone: [] } };
}

function freshRound(state: GameState, round: number): Omit<CombatState, "gone"> {
  const ap: Record<string, number> = {};
  for (const u of state.units) ap[u.id] = u.maxAp;
  return { side: "party", round, ap, acted: [] };
}

export function apOf(state: GameState, unitId: string): number {
  return state.combat?.ap[unitId] ?? 0;
}

/** Any other unit blocks movement in combat, friend or foe, in the fight or not. */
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
  return findPath(state.map, state.rules.movement, u.pos, to, blockedFor(state, unitId));
}

/** The party unit `unitId` when it may act now: the party's turn, and it is standing. */
export function partyTurn(state: GameState, unitId: string): Unit | null {
  const c = state.combat;
  const u = unitById(state, unitId);
  if (!c || state.outcome || c.side !== "party" || !u || u.faction !== "party" || !isStanding(u)) return null;
  return u;
}

/** The party moves one unit along a path it can afford. Anything invalid is ignored. */
export function moveUnit(state: GameState, unitId: string, to: Pos): GameState {
  const u = partyTurn(state, unitId);
  if (!u) return state;
  const path = combatPath(state, unitId, to);
  if (path === null || path.length === 0) return state;
  const cost = pathCost(state.rules.movement, u.pos, path);
  if (cost > apOf(state, unitId)) return state;
  return placeUnit(state, unitId, to, cost);
}

function placeUnit(state: GameState, unitId: string, to: Pos, cost: number): GameState {
  return spendAp(updateUnit(state, unitId, { pos: to }), unitId, cost);
}

export function updateUnit(state: GameState, unitId: string, patch: Partial<Unit>): GameState {
  return { ...state, units: state.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)) };
}

export function spendAp(state: GameState, unitId: string, cost: number): GameState {
  const c = state.combat!;
  return { ...state, combat: { ...c, ap: { ...c.ap, [unitId]: (c.ap[unitId] ?? 0) - cost } } };
}

// ---------------------------------------------------------------------------------------
// Ammo and reloading

/**
 * Rounds `u` has to reload its weapon from: a hostile's own reserve, or for the party the
 * matching rounds in its quick slots plus the pool.
 */
export function spareRounds(state: GameState, u: Unit): number {
  const ammo = state.rules.weapons[u.weapon].ammo;
  if (ammo === null) return 0;
  if (u.reserve !== null) return u.reserve;
  const item = ammoItem(state.rules, ammo);
  const inSlots = u.quick.reduce((n, s) => n + (s && s.item === item ? s.count : 0), 0);
  return inSlots + state.pool.reduce((n, s) => n + (s.item === item ? s.count : 0), 0);
}

/** AP the next reload costs `u`: the reload, plus the pool cost when its rounds come from the pool. */
export function reloadCost(state: GameState, u: Unit): number {
  const fromPool = u.reserve === null && ammoSource(state, u)?.place.type === "pool";
  return state.rules.combat.reloadAp + (fromPool ? state.rules.inventory.poolAp : 0);
}

/**
 * Whether `u` could reload now: a firearm not full and spare rounds; in combat, also the AP.
 * Outside combat, party members reload for free.
 */
export function canReload(state: GameState, u: Unit): boolean {
  const w = state.rules.weapons[u.weapon];
  if (w.ammo === null || !isStanding(u) || u.loaded >= w.magazine || spareRounds(state, u) === 0) return false;
  return state.combat === null ? u.faction === "party" : apOf(state, u.id) >= reloadCost(state, u);
}

/** Tops the magazine up from one source: a hostile's reserve, or the party's next ammo source. */
function doReload(state: GameState, u: Unit, events: CombatEvent[]): GameState {
  const w = state.rules.weapons[u.weapon];
  const need = w.magazine - u.loaded;
  let s = state.combat ? spendAp(state, u.id, reloadCost(state, u)) : state;
  let rounds: number;
  if (u.reserve !== null) {
    rounds = Math.min(need, u.reserve);
    s = updateUnit(s, u.id, { loaded: u.loaded + rounds, reserve: u.reserve - rounds });
  } else {
    const source = ammoSource(state, u)!;
    rounds = Math.min(need, source.rounds);
    const item = ammoItem(state.rules, w.ammo)!;
    if (source.place.type === "quick") {
      const left = source.rounds - rounds;
      s = updateUnit(s, u.id, {
        loaded: u.loaded + rounds,
        quick: withSlot(u, source.place.slot, { item, count: left }),
      });
    } else {
      s = updateUnit(s, u.id, { loaded: u.loaded + rounds });
      s = { ...s, pool: addToPool(s.pool, item, -rounds) };
    }
  }
  events.push({ type: "reload", unit: u.id, rounds });
  return s;
}

/** A party unit reloads its weapon: in its turn in combat, or any time while exploring. Anything invalid is ignored. */
export function reloadUnit(state: GameState, unitId: string): GameState {
  const u = state.combat ? partyTurn(state, unitId) : unitById(state, unitId);
  if (!u || u.faction !== "party" || !canReload(state, u)) return state;
  const events: CombatEvent[] = [];
  return settle(doReload(state, u, events), events);
}

// ---------------------------------------------------------------------------------------
// Attacks

/** Whether `attacker` could attack `target` with `weapon` right now with the AP it has. */
export function canAttack(state: GameState, attacker: Unit, target: Unit, weapon: WeaponId = attacker.weapon): boolean {
  if (!weaponsOf(state.rules, attacker).includes(weapon)) return false;
  if (target.faction === attacker.faction || !isStanding(target) || !isStanding(attacker)) return false;
  if (apOf(state, attacker.id) < state.rules.weapons[weapon].apCost) return false;
  return assessAttack(state, attacker, target, attacker.pos, weapon).blocker === null;
}

/** A party unit attacks a hostile with one of its weapons. Anything invalid is ignored. */
export function attackUnit(state: GameState, attackerId: string, targetId: string, weapon: WeaponId): GameState {
  const a = partyTurn(state, attackerId);
  const t = unitById(state, targetId);
  if (!a || !t || !canAttack(state, a, t, weapon)) return state;
  const events: CombatEvent[] = [];
  return settle(strike(state, a, t, weapon, events), events);
}

/** What a hit leaving the target on `hp` does beyond the damage. */
function effectOf(state: GameState, target: Unit, hp: number, weapon: Weapon): AttackEffect | null {
  if (hp === 0) {
    if (target.faction === "party") return "knocked-out"; // spec: knocked out, not dead
    return weapon.subdues && target.kind === "human" ? "subdued" : "killed";
  }
  if (target.profile === "coward" && hp <= target.maxHp * state.rules.ai.cowardSurrenderAt) return "surrendered";
  return null;
}

/** Resolves one attack: spends AP and a round, applies damage, records the event. */
function strike(state: GameState, attacker: Unit, target: Unit, weaponId: WeaponId, events: CombatEvent[]): GameState {
  const { weapon, hit } = assessAttack(state, attacker, target, attacker.pos, weaponId);
  let s = spendAp(state, attacker.id, weapon.apCost);
  if (weapon.ammo !== null) s = updateUnit(s, attacker.id, { loaded: attacker.loaded - 1 });
  const damage = hit ? weapon.damage : 0;
  const hp = Math.max(0, target.hp - damage);
  const effect = hit ? effectOf(state, target, hp, weapon) : null;
  events.push({ type: "attack", attacker: attacker.id, target: target.id, weapon: weaponId, at: target.pos, hit, damage, effect });
  switch (effect) {
    case "killed": return removeHostile(s, target);
    case "knocked-out": return updateUnit(s, target.id, { hp: 0, condition: "down" });
    case "subdued": return updateUnit(s, target.id, { hp: 0, condition: "subdued" });
    case "surrendered": return updateUnit(s, target.id, { hp, condition: "surrendered" });
    case null: return updateUnit(s, target.id, { hp });
  }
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
 * After anything that can end a fight: victory when no hostile is still fighting (killed,
 * fled, subdued or surrendered; knocked-out party members get up on 1 HP), defeat when the
 * whole party is down.
 */
export function settle(state: GameState, events: CombatEvent[]): GameState {
  if (!state.combat) return { ...state, events };
  if (partyUnits(state).every((u) => !isStanding(u))) {
    return { ...state, outcome: "defeat", events: [...events, { type: "defeat" }] };
  }
  if (activeHostiles(state).length === 0) {
    // PLACEHOLDER: lasting injuries for the knocked out come with the `knockout` milestone.
    const units = state.units.map((u) =>
      u.faction === "party" && u.condition === "down" ? { ...u, condition: "standing" as const, hp: 1 } : u,
    );
    return { ...state, units, combat: null, events: [...events, { type: "victory" }] };
  }
  return { ...state, events };
}

/** Something a unit could do right now. Grows as combat does (items, ...). */
export type CombatOption = "move" | "attack" | "reload" | "heal";

/**
 * What the unit can still do this turn with the AP it has left. Empty means it is done:
 * the UI moves on to the next unit, and ends the turn when no party unit can act.
 * Every new combat action must be added here, or units will be skipped while they still
 * have something useful to do.
 */
export function combatOptions(state: GameState, unitId: string): CombatOption[] {
  const u = unitById(state, unitId);
  if (!state.combat || state.outcome || !u || !isStanding(u)) return [];
  const ap = apOf(state, unitId);
  const options: CombatOption[] = [];
  const blocked = blockedFor(state, unitId);
  const canMove = DIRS.some((d) => {
    const p = { x: u.pos.x + d.x, y: u.pos.y + d.y };
    return canStep(state.map, u.pos, p) && !blocked(p) && stepCost(state.rules.movement, u.pos, p) <= ap;
  });
  if (canMove) options.push("move");
  if (state.units.some((t) => weaponsOf(state.rules, u).some((w) => canAttack(state, u, t, w)))) options.push("attack");
  if (canReload(state, u)) options.push("reload");
  if (canHealSomeone(state, u)) options.push("heal");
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

/** One thing a hostile does after moving. */
export type EnemyStep =
  | { readonly type: "attack"; readonly target: string; readonly weapon: WeaponId }
  | { readonly type: "reload" };

export interface EnemyMove {
  readonly unitId: string;
  /** Steps after the unit's current tile; empty when it stays put. */
  readonly path: readonly Pos[];
  /** What it does once there, in order. */
  readonly steps: readonly EnemyStep[];
  /** It is running away: if it ends out of the party's sight, it has fled. */
  readonly fleeing: boolean;
}

/** Whether the unit's pack has lost its scatter share (half, by default) or more: the rest scatter. */
export function packScatters(state: GameState, u: Unit): boolean {
  if (u.pack === null || !state.combat) return false;
  const alive = activeHostiles(state).filter((h) => h.pack === u.pack).length;
  const lost = state.combat.gone.filter((g) => g.pack === u.pack).length;
  return lost > 0 && lost >= (alive + lost) * state.rules.ai.packScatterAt;
}

/** Whether any standing party member can see `p`. */
function seenByParty(state: GameState, p: Pos): boolean {
  return partyUnits(state).some((u) => isStanding(u) && canSeeFrom(state, u.pos, p));
}

/** Walks as far along `path` as `ap` allows. */
function affordable(state: GameState, from: Pos, path: readonly Pos[], ap: number): Pos[] {
  const out: Pos[] = [];
  let spent = 0;
  let prev = from;
  for (const p of path) {
    spent += stepCost(state.rules.movement, prev, p);
    if (spent > ap) break;
    out.push(p);
    prev = p;
  }
  return out;
}

const stayPut = (u: Unit): EnemyMove => ({ unitId: u.id, path: [], steps: [], fleeing: false });

/** Lexicographic comparison: is `a` strictly better (larger) than `b`? */
function better(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!, y = b[i] ?? -Infinity;
    if (x !== y) return x > y;
  }
  return false;
}

/** What the next hostile to act will do, or null when every hostile still fighting has acted. */
export function nextEnemyMove(state: GameState): EnemyMove | null {
  const c = state.combat;
  if (!c || state.outcome || c.side !== "hostile") return null;
  const me = activeHostiles(state).find((u) => !c.acted.includes(u.id));
  if (!me) return null;
  const ap = apOf(state, me.id);
  switch (me.profile) {
    case "pack": return packScatters(state, me) ? planFlee(state, me, ap) : planHunt(state, me, ap);
    case "gunman":
    case "coward": return planGunman(state, me, ap);
    case null: return stayPut(me);
  }
}

/**
 * The `pack` profile (spec: Enemies):
 * - Goes for the weakest standing party member (lowest HP, then party order) it can reach,
 *   taking the cheapest free tile next to it, so successive dogs spread around the target.
 * - Bites as many times as its remaining AP allows once adjacent.
 * - When half the pack is gone, scatters (`planFlee`).
 */
function planHunt(state: GameState, dog: Unit, ap: number): EnemyMove {
  const blocked = blockedFor(state, dog.id);
  const targets = partyUnits(state)
    .filter(isStanding)
    .sort((a, b) => a.hp - b.hp || state.party.indexOf(a.id) - state.party.indexOf(b.id));

  for (const target of targets) {
    // Already next to it: bite.
    if (assessAttack(state, dog, target).blocker === null) {
      return { unitId: dog.id, path: [], steps: meleeHits(state, ap, dog.weapon, target), fleeing: false };
    }
    // The cheapest free tile from which it could bite.
    let best: Pos[] | null = null;
    let bestCost = Infinity;
    for (const d of DIRS) {
      const spot = { x: target.pos.x + d.x, y: target.pos.y + d.y };
      if (blocked(spot) || !canStep(state.map, spot, target.pos)) continue;
      const path = findPath(state.map, state.rules.movement, dog.pos, spot, blocked);
      if (path === null) continue;
      const cost = pathCost(state.rules.movement, dog.pos, path);
      if (cost < bestCost) {
        best = path;
        bestCost = cost;
      }
    }
    if (best === null) continue; // can't get at this one; try the next weakest
    const path = affordable(state, dog.pos, best, ap);
    const arrived = path.length === best.length;
    const left = ap - pathCost(state.rules.movement, dog.pos, path);
    return { unitId: dog.id, path, steps: arrived ? meleeHits(state, left, dog.weapon, target) : [], fleeing: false };
  }
  return stayPut(dog);
}

/** Melee hits on `target` that the AP pays for, stopping once it would be down. */
function meleeHits(state: GameState, ap: number, weapon: WeaponId, target: Unit): EnemyStep[] {
  const w = state.rules.weapons[weapon];
  const out: EnemyStep[] = [];
  let hp = target.hp;
  for (let left = ap; left >= w.apCost && hp > 0; left -= w.apCost) {
    out.push({ type: "attack", target: target.id, weapon });
    hp -= w.damage; // melee always hits (placeholder rule)
  }
  return out;
}

/** Runs to the reachable tile furthest from the party, preferring one out of its sight. */
function planFlee(state: GameState, me: Unit, ap: number): EnemyMove {
  const blocked = blockedFor(state, me.id);
  const party = partyUnits(state).filter(isStanding);
  const options = [{ pos: me.pos, cost: 0 }, ...reachable(state.map, state.rules.movement, me.pos, ap, blocked)];
  const away = (p: Pos): number => Math.min(...party.map((u) => distance(u.pos, p)));
  let best = options[0]!;
  let bestKey: number[] = [-1, -1, 0];
  for (const o of options) {
    const key = [seenByParty(state, o.pos) ? 0 : 1, away(o.pos), -o.cost];
    if (better(key, bestKey)) {
      best = o;
      bestKey = key;
    }
  }
  const path = samePos(best.pos, me.pos) ? [] : (findPath(state.map, state.rules.movement, me.pos, best.pos, blocked) ?? []);
  return { unitId: me.id, path, steps: [], fleeing: true };
}

/**
 * The `gunman` profile (spec: Enemies: uses cover, keeps distance, retreats when hurt), also
 * used by the `coward` until it surrenders. It weighs every tile it can reach this turn,
 * using the same hit rule as everyone else:
 * - Normally: the damage it could deal from there, less `ai.exposureWeight` for each party
 *   member who could hit it there (that's using cover); then keeping its distance; then the
 *   cheapest move.
 * - Hurt, or out of ammo: how few party members could hit it, then distance, then damage.
 * It only takes shots that hit (it knows the rule), reloads when it needs to, and tops the
 * magazine up with AP to spare.
 */
function planGunman(state: GameState, me: Unit, ap: number): EnemyMove {
  const party = partyUnits(state).filter(isStanding);
  if (party.length === 0) return stayPut(me);
  const { ai } = state.rules;
  const gun = state.rules.weapons[me.weapon];
  const outOfAmmo = gun.ammo !== null && me.loaded === 0 && spareRounds(state, me) === 0;
  const hurt = me.hp <= me.maxHp * ai.gunmanRetreatAt || outOfAmmo;
  const blocked = blockedFor(state, me.id);
  const options = [{ pos: me.pos, cost: 0 }, ...reachable(state.map, state.rules.movement, me.pos, ap, blocked)];

  let best: { pos: Pos; steps: EnemyStep[] } | null = null;
  let bestKey: number[] = [];
  for (const o of options) {
    const there: Unit = { ...me, pos: o.pos };
    const plan = shotsFrom(state, there, ap - o.cost, party);
    const exposure = party.filter((p) => threatens(state, p, there)).length;
    const near = Math.min(...party.map((p) => distance(p.pos, o.pos)));
    const key = hurt
      ? [-exposure, near, plan.damage, -o.cost]
      : [plan.damage - ai.exposureWeight * exposure, Math.min(near, ai.keepDistance), -o.cost];
    if (best === null || better(key, bestKey)) {
      best = { pos: o.pos, steps: plan.steps };
      bestKey = key;
    }
  }
  const to = best!.pos;
  const path = samePos(to, me.pos) ? [] : (findPath(state.map, state.rules.movement, me.pos, to, blocked) ?? []);
  return { unitId: me.id, path, steps: best!.steps, fleeing: false };
}

/** Whether `p` could hit `target` from where `p` stands, with its main weapon (assumed loaded) or in melee. */
function threatens(state: GameState, p: Unit, target: Unit): boolean {
  const armed: Unit = { ...p, loaded: Math.max(1, p.loaded) };
  return weaponsOf(state.rules, p).some((w) => assessAttack(state, armed, target, p.pos, w).hit);
}

/** What a gunman at `me.pos` with `ap` left would do there: reload as needed, then attacks that hit. */
function shotsFrom(
  state: GameState,
  me: Unit,
  ap: number,
  party: readonly Unit[],
): { steps: EnemyStep[]; damage: number } {
  const { weapons } = state.rules;
  const reloadAp = state.rules.combat.reloadAp;
  const gun = weapons[me.weapon];
  const hp = new Map(party.map((p) => [p.id, p.hp]));
  const byWeakness = [...party].sort((a, b) => a.hp - b.hp || state.party.indexOf(a.id) - state.party.indexOf(b.id));
  const hitsWith = (w: WeaponId): Unit[] =>
    byWeakness.filter((p) => assessAttack(state, { ...me, loaded: 1 }, p, me.pos, w).hit);
  const gunTargets = gun.ammo === null ? [] : hitsWith(me.weapon);
  const meleeWeapon = weaponsOf(state.rules, me).find((w) => weapons[w].melee);
  const meleeTargets = meleeWeapon ? hitsWith(meleeWeapon) : [];

  const steps: EnemyStep[] = [];
  let loaded = me.loaded, spare = spareRounds(state, me), left = ap, damage = 0;
  const alive = (t: Unit): boolean => (hp.get(t.id) ?? 0) > 0;
  const attack = (t: Unit, w: WeaponId): void => {
    steps.push({ type: "attack", target: t.id, weapon: w });
    left -= weapons[w].apCost;
    damage += Math.min(weapons[w].damage, hp.get(t.id) ?? 0);
    hp.set(t.id, (hp.get(t.id) ?? 0) - weapons[w].damage);
  };
  for (;;) {
    const gunTarget = gunTargets.find(alive);
    if (gunTarget && loaded === 0 && spare > 0 && left >= reloadAp + gun.apCost) {
      const n = Math.min(gun.magazine, spare);
      steps.push({ type: "reload" });
      loaded += n;
      spare -= n;
      left -= reloadAp;
      continue;
    }
    if (gunTarget && loaded > 0 && left >= gun.apCost) {
      attack(gunTarget, me.weapon);
      loaded--;
      continue;
    }
    const meleeTarget = meleeTargets.find(alive);
    if (meleeWeapon && meleeTarget && left >= weapons[meleeWeapon].apCost) {
      attack(meleeTarget, meleeWeapon);
      continue;
    }
    break;
  }
  // AP to spare: top the magazine up for next turn.
  if (gun.ammo !== null && loaded < gun.magazine && spare > 0 && left >= reloadAp) steps.push({ type: "reload" });
  return { steps, damage };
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
    : placeUnit(state, self.id, move.path[move.path.length - 1]!, pathCost(state.rules.movement, self.pos, move.path));
  s = { ...s, combat: { ...s.combat!, acted: [...c.acted, self.id] } };
  const events: CombatEvent[] = [];

  for (const step of move.steps) {
    const me = unitById(s, self.id);
    if (!me || !isStanding(me)) break;
    if (step.type === "reload") {
      if (!canReload(s, me)) break;
      s = doReload(s, me, events);
      continue;
    }
    const target = unitById(s, step.target);
    if (!target || !canAttack(s, me, target, step.weapon)) break;
    s = strike(s, me, target, step.weapon, events);
  }
  const me = unitById(s, self.id);
  if (me && move.fleeing && !seenByParty(s, me.pos)) {
    events.push({ type: "fled", unit: me.id, at: me.pos });
    s = removeHostile(s, me);
  }
  return settle(s, events);
}
