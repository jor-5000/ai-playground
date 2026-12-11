import { isAdjacent, samePos, type Pos } from "./grid";
import { canStep, findPath } from "./path";
import { blockedForParty, leader, unitById, type GameState, type Unit } from "./state";

/**
 * Everything that can change the game. The action log plus the starting state
 * reproduces any game exactly.
 *
 * - `travelTo`: the player clicked a tile while exploring; the party starts walking there.
 * - `advance`: the party takes one step along its route. Real time lives outside the core:
 *   the game loop dispatches this on a timer.
 */
export type Action =
  | { readonly type: "travelTo"; readonly to: Pos }
  | { readonly type: "advance" };

export function apply(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "travelTo": return travelTo(state, action.to);
    case "advance": return advance(state);
  }
}

/** The leader's route to `to`, or null when it can't be reached. */
export function planRoute(state: GameState, to: Pos): Pos[] | null {
  return findPath(state.map, leader(state).pos, to, (p) => blockedForParty(state, p));
}

function travelTo(state: GameState, to: Pos): GameState {
  const route = planRoute(state, to);
  if (route === null) return state; // unreachable: ignore the click
  if (route.length === 0) return { ...state, destination: null, route: [] };
  return { ...state, destination: to, route };
}

function advance(state: GameState): GameState {
  if (state.destination === null) return state;
  const lead = leader(state);

  // Re-plan when the next step is no longer possible (something moved into the way).
  let route = state.route;
  const planned = route[0];
  if (planned === undefined || !canStep(state.map, lead.pos, planned) || blockedForParty(state, planned)) {
    const replanned = planRoute(state, state.destination);
    if (replanned === null || replanned.length === 0) return { ...state, destination: null, route: [] };
    route = replanned;
  }

  const next = route[0]!;
  const rest = route.slice(1);
  return {
    ...state,
    units: moveParty(state, next),
    route: rest,
    destination: rest.length === 0 ? null : state.destination,
  };
}

/**
 * Moves the leader to `next` and each follower after the unit ahead of it.
 *
 * - A follower steps into the tile its predecessor just left when that tile is adjacent;
 *   otherwise it takes one step towards it, and waits if the way is blocked.
 * - If the leader steps onto a follower (walking back through the line), they swap places,
 *   so units never overlap.
 */
function moveParty(state: GameState, next: Pos): Unit[] {
  const ids = state.party;
  const oldPos = new Map<string, Pos>();
  for (const id of ids) {
    const u = unitById(state, id);
    if (u) oldPos.set(id, u.pos);
  }
  const newPos = new Map<string, Pos>();
  const leaderId = ids[0]!;
  const leaderOld = oldPos.get(leaderId)!;
  newPos.set(leaderId, next);

  // Walking back through the line: the follower standing on `next` swaps with the leader.
  const swapped = ids.slice(1).find((id) => samePos(oldPos.get(id)!, next));
  if (swapped !== undefined) newPos.set(swapped, leaderOld);

  const occupied = (p: Pos, self: string): boolean => {
    for (const id of ids) {
      if (id === self) continue;
      const at = newPos.get(id) ?? oldPos.get(id)!;
      if (samePos(at, p)) return true;
    }
    return blockedForParty(state, p);
  };

  for (let i = 1; i < ids.length; i++) {
    const id = ids[i]!;
    if (newPos.has(id)) continue; // already placed by the swap
    const here = oldPos.get(id)!;
    const target = oldPos.get(ids[i - 1]!)!;
    let to = here;
    if (samePos(target, here)) {
      to = here;
    } else if (isAdjacent(here, target) && canStep(state.map, here, target)) {
      if (!occupied(target, id)) to = target;
    } else {
      const path = findPath(state.map, here, target, (p) => occupied(p, id) && !samePos(p, target));
      const step = path?.[0];
      if (step !== undefined && !occupied(step, id)) to = step;
    }
    newPos.set(id, to);
  }

  return state.units.map((u) => {
    const p = newPos.get(u.id);
    return p === undefined || samePos(p, u.pos) ? u : { ...u, pos: p };
  });
}
