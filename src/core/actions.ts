import { endTurn, enemyAct, moveUnit } from "./combat";
import { advance, travelTo } from "./explore";
import type { Pos } from "./grid";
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
 * - `endTurn`: the player hands the turn to the hostiles.
 * - `enemyAct`: the next hostile acts (the loop dispatches these one by one so each can be
 *   watched); after the last one, a new round starts.
 */
export type Action =
  | { readonly type: "travelTo"; readonly to: Pos }
  | { readonly type: "advance" }
  | { readonly type: "move"; readonly unitId: string; readonly to: Pos }
  | { readonly type: "endTurn" }
  | { readonly type: "enemyAct" };

export function apply(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "travelTo": return travelTo(state, action.to);
    case "advance": return advance(state);
    case "move": return moveUnit(state, action.unitId, action.to);
    case "endTurn": return endTurn(state);
    case "enemyAct": return enemyAct(state);
  }
}

export { planRoute } from "./explore";
