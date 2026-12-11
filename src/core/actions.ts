import { isAdjacent, samePos, type Pos } from "./grid";
import { canStep, findPath } from "./path";
import { blockedForParty, leader, unitAt, unitById, type GameState, type Unit } from "./state";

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

// Extra path cost for walking through a follower: about three steps' worth, so the leader
// goes around the party in the open and only swaps places where there's no room (corridors).
const THROUGH_FOLLOWER_PENALTY = 6;

/** The leader's route to `to`, or null when it can't be reached. */
export function planRoute(state: GameState, to: Pos): Pos[] | null {
  const lead = leader(state);
  return findPath(
    state.map,
    lead.pos,
    to,
    (p) => blockedForParty(state, p),
    (p) => {
      const u = unitAt(state, p);
      return u !== undefined && u.faction === "party" && u.id !== lead.id ? THROUGH_FOLLOWER_PENALTY : 0;
    },
  );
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
    ...moveParty(state, next),
    route: rest,
    destination: rest.length === 0 ? null : state.destination,
  };
}

/**
 * Moves the leader to `next` and lets each follower trail the unit ahead of it.
 *
 * - A follower that is still next to the unit ahead stays put (no stepping backwards
 *   when the leader turns or walks around it).
 * - Otherwise it steps into the tile the unit ahead just left, or, when that isn't
 *   possible, one step towards that unit; it waits if the way is blocked.
 * - If the leader steps onto a follower (walking back through the line where there's no
 *   room to go around), they swap places and that follower becomes first in line, so
 *   units never overlap and the line re-forms behind the leader.
 */
function moveParty(state: GameState, next: Pos): { units: Unit[]; party: string[] } {
  const oldPos = new Map<string, Pos>();
  for (const id of state.party) {
    const u = unitById(state, id);
    if (u) oldPos.set(id, u.pos);
  }
  const leaderId = state.party[0]!;
  const leaderOld = oldPos.get(leaderId)!;
  const newPos = new Map<string, Pos>([[leaderId, next]]);

  let ids = state.party;
  const swapped = ids.slice(1).find((id) => samePos(oldPos.get(id)!, next));
  if (swapped !== undefined) {
    newPos.set(swapped, leaderOld);
    ids = [leaderId, swapped, ...ids.slice(1).filter((id) => id !== swapped)];
  }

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
    const aheadId = ids[i - 1]!;
    const ahead = newPos.get(aheadId)!;
    const trail = oldPos.get(aheadId)!;
    let to = here;
    if (isAdjacent(here, ahead)) {
      to = here;
    } else if (isAdjacent(here, trail) && canStep(state.map, here, trail) && !occupied(trail, id)) {
      to = trail;
    } else {
      const path = findPath(state.map, here, ahead, (p) => occupied(p, id) && !samePos(p, ahead));
      const step = path?.[0];
      if (step !== undefined && !samePos(step, ahead) && !occupied(step, id)) to = step;
    }
    newPos.set(id, to);
  }

  const units = state.units.map((u) => {
    const p = newPos.get(u.id);
    return p === undefined || samePos(p, u.pos) ? u : { ...u, pos: p };
  });
  return { units, party: [...ids] };
}
