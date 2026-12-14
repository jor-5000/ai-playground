import { attackUnit, endTurn, enemyAct, moveUnit, reloadUnit } from "./combat";
import { advance, travelTo } from "./explore";
import type { Pos } from "./grid";
import type { Place } from "./inventory";
import { moveItem, useMedkit } from "./items";
import type { ItemId, Rules, WeaponId } from "./rules";
import type { GameState } from "./state";

/**
 * Everything that can change the game. The action log plus the starting state
 * reproduces any game exactly. An action that isn't valid right now returns the
 * state unchanged (the same object).
 *
 * Exploring:
 * - `travelTo`: the player clicked a tile; the party starts walking there.
 * - `advance`: the party takes one step along its route. Real time lives outside the core:
 *   the game loop dispatches this on a timer.
 *
 * Combat:
 * - `move`: the player moves one party unit along a path it can afford.
 * - `attack`: a party unit attacks a hostile with one of its weapons (its own, or the melee
 *   fallback every human has).
 * - `reload`: a party unit reloads its firearm: from ammo in its quick slots at the normal
 *   cost, else from the pool at the pool cost on top. Free while exploring.
 * - `endTurn`: the player hands the turn to the hostiles.
 * - `enemyAct`: the next hostile acts (the loop dispatches these one by one so each can be
 *   watched); after the last one, a new round starts.
 *
 * Inventory (spec: Inventory; free while exploring, the pool AP in combat):
 * - `moveItem`: moves items between the shared pool and the party's weapon and quick slots.
 * - `useMedkit`: a party member uses a medkit (from its quick slot or the pool) on itself or
 *   someone next to it.
 *
 * Tuning:
 * - `setRules`: replaces the tunable numbers (rules.ts) from the next action on. Logged like
 *   any other action, so a game tuned mid-play still replays exactly. Numbers copied onto
 *   units when the scenario starts (HP, AP per round, weapon) don't change until a restart.
 */
export type Action =
  | { readonly type: "travelTo"; readonly to: Pos }
  | { readonly type: "advance" }
  | { readonly type: "move"; readonly unitId: string; readonly to: Pos }
  | { readonly type: "attack"; readonly unitId: string; readonly targetId: string; readonly weapon: WeaponId }
  | { readonly type: "reload"; readonly unitId: string }
  | {
      readonly type: "moveItem";
      readonly item: ItemId;
      readonly count: number;
      readonly from: Place;
      readonly to: Place;
    }
  | { readonly type: "useMedkit"; readonly unitId: string; readonly from: Place; readonly targetId: string }
  | { readonly type: "endTurn" }
  | { readonly type: "enemyAct" }
  | { readonly type: "setRules"; readonly rules: Rules };

/**
 * Applies one action. `events` on the result describes what this action did (hits,
 * misses, a dog fleeing, the fight ending), for the screen to show; it is empty after any
 * action that produced none.
 */
export function apply(state: GameState, action: Action): GameState {
  if (state.outcome) return state; // game over: nothing more happens
  const next = step(state, action);
  if (next === state || next.events !== state.events || next.events.length === 0) return next;
  return { ...next, events: [] };
}

function step(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "travelTo": return travelTo(state, action.to);
    case "advance": return advance(state);
    case "move": return moveUnit(state, action.unitId, action.to);
    case "attack": return attackUnit(state, action.unitId, action.targetId, action.weapon);
    case "reload": return reloadUnit(state, action.unitId);
    case "moveItem": return moveItem(state, action.item, action.count, action.from, action.to);
    case "useMedkit": return useMedkit(state, action.unitId, action.from, action.targetId);
    case "endTurn": return endTurn(state);
    case "enemyAct": return enemyAct(state);
    case "setRules": return { ...state, rules: action.rules };
  }
}

export { planRoute } from "./explore";
