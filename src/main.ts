import { apply, planRoute, type Action } from "./core/actions";
import { apOf, canAct, combatPath, nextEnemyMove } from "./core/combat";
import { samePos, type Pos } from "./core/grid";
import { pathCost, reachable } from "./core/path";
import { leader, unitAt, unitById, type GameState } from "./core/state";
import { CameraPad } from "./render/camera-pad";
import { Hud } from "./render/hud";
import { NO_PREVIEW, View, walkDuration, type Preview } from "./render/view";
import { DEFAULT_SCENARIO, findScenario } from "./scenarios";
import { buildState } from "./scenarios/types";

/** Pause after each enemy's move so the turn can be followed. */
const ENEMY_PAUSE_MS = 250;
/** Pause after the party's last possible move before the turn ends by itself. */
const AUTO_END_PAUSE_MS = 400;

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing #game canvas");
const buildEl = document.querySelector<HTMLElement>("#build");
if (buildEl) buildEl.textContent = __BUILD_LABEL__;

const requested = new URLSearchParams(location.search).get("scenario");
const scenario = findScenario(requested) ?? DEFAULT_SCENARIO;
if (requested !== null && scenario.id !== requested) {
  console.warn(`Unknown scenario '${requested}', loading '${scenario.id}'`);
}

const initial = buildState(scenario);
let state: GameState = initial;
const log: Action[] = [];
const view = new View(canvas);

// Input-only state: which party unit the player is commanding in combat. Not part of the
// game state, because it changes nothing in the rules.
let selected: string | null = null;

let nextStepAt = 0;
let nextEnemyAt = 0;
let autoEndAt: number | null = null;
let hover: Pos | null = null;
let preview: Preview = NO_PREVIEW;
let previewFor: { state: GameState; hover: Pos | null; selected: string | null } | null = null;

function dispatch(action: Action, now = performance.now(), paths?: ReadonlyMap<string, readonly Pos[]>): boolean {
  const before = state;
  state = apply(state, action);
  if (state === before) return false;
  log.push(action);
  view.sync(state, now, paths);
  if (action.type === "advance") {
    // The leader's next step starts when this one ends on screen.
    nextStepAt = now + walkDuration(leader(before).pos, leader(state).pos);
  }
  if (state.combat?.side === "party") keepSelectionUseful();
  else selected = null;
  return true;
}

/**
 * In the party's turn, keep a unit that can still act selected: when the selected unit can't
 * do anything more, move on to the next one in party order that can.
 */
function keepSelectionUseful(): void {
  if (selected !== null && canAct(state, selected)) return;
  const ids = state.party;
  const from = selected === null ? -1 : ids.indexOf(selected);
  for (let k = 1; k <= ids.length; k++) {
    const id = ids[(from + k) % ids.length]!;
    if (canAct(state, id)) {
      selected = id;
      return;
    }
  }
  selected ??= ids[0] ?? null; // nobody can act: the turn is about to end by itself
}

/** When no party unit can do anything more, end the turn (after the last move plays out). */
function autoEndTurn(now: number): void {
  if (state.combat?.side !== "party" || view.animating(now)) return;
  if (state.party.some((id) => canAct(state, id))) {
    autoEndAt = null;
    return;
  }
  autoEndAt ??= now + AUTO_END_PAUSE_MS;
  if (now >= autoEndAt) {
    autoEndAt = null;
    endTurn();
  }
}

function updatePreview(): void {
  if (previewFor && previewFor.state === state && previewFor.hover === hover && previewFor.selected === selected) return;
  previewFor = { state, hover, selected };
  const c = state.combat;
  if (!c) {
    preview = { ...NO_PREVIEW, hover, path: hover ? planRoute(state, hover) : null };
    return;
  }
  const unit = selected !== null && c.side === "party" ? unitById(state, selected) : undefined;
  if (!unit) {
    preview = NO_PREVIEW;
    return;
  }
  const ap = apOf(state, unit.id);
  const reach = reachable(state.map, unit.pos, ap, (p) => unitAt(state, p) !== undefined).map((r) => r.pos);
  // Hovering a unit (to select it) shows no path.
  const onUnit = hover !== null && unitAt(state, hover) !== undefined;
  const path = hover && !onUnit ? combatPath(state, unit.id, hover) : null;
  const cost = path ? pathCost(unit.pos, path) : null;
  preview = {
    hover: onUnit ? null : hover,
    path,
    cost,
    affordable: cost !== null && cost <= ap,
    selected: unit.id,
    reach,
  };
}

function runEnemyTurn(now: number): void {
  if (state.combat?.side !== "hostile" || now < nextEnemyAt || view.animating(now)) return;
  const move = nextEnemyMove(state);
  const paths = move && move.path.length > 0 ? new Map([[move.unitId, move.path]]) : undefined;
  dispatch({ type: "enemyAct" }, now, paths);
  nextEnemyAt = (paths ? view.animationsEnd() : now) + ENEMY_PAUSE_MS;
}

function frame(now: number): void {
  if (!state.combat && state.destination !== null && now >= nextStepAt) dispatch({ type: "advance" }, now);
  autoEndTurn(now);
  runEnemyTurn(now);
  updatePreview();
  view.draw(state, now, preview);
  hud.update(state, selected);
  cameraPad.update(now);
  requestAnimationFrame(frame);
}

function endTurn(): void {
  if (dispatch({ type: "endTurn" })) nextEnemyAt = performance.now() + ENEMY_PAUSE_MS;
}

function select(unitId: string): void {
  const u = unitById(state, unitId);
  if (state.combat?.side === "party" && u?.faction === "party") selected = unitId;
}

function cycleSelection(): void {
  if (state.combat?.side !== "party" || state.party.length === 0) return;
  const i = selected === null ? -1 : state.party.indexOf(selected);
  selected = state.party[(i + 1) % state.party.length] ?? null;
}

function clickTile(t: Pos): void {
  const c = state.combat;
  if (!c) {
    const walking = state.destination !== null;
    dispatch({ type: "travelTo", to: t });
    // Starting from standstill, take the first step now; mid-walk, keep the current rhythm.
    if (!walking) nextStepAt = performance.now();
    return;
  }
  if (c.side !== "party") return;
  const clicked = unitAt(state, t);
  if (clicked?.faction === "party") {
    select(clicked.id);
    return;
  }
  if (selected === null || view.animating(performance.now())) return;
  const path = combatPath(state, selected, t);
  if (path) dispatch({ type: "move", unitId: selected, to: t }, performance.now(), new Map([[selected, path]]));
}

const hud = new Hud(document.querySelector<HTMLElement>("#hud")!, { onEndTurn: endTurn, onSelect: select });
const cameraPad = new CameraPad(document.querySelector<HTMLElement>("#camera-pad")!, view);

function canvasPoint(e: PointerEvent): { x: number; y: number } {
  const r = canvas!.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

canvas.addEventListener("pointermove", (e) => {
  const p = canvasPoint(e);
  const t = view.screenToTile(state, p.x, p.y);
  if (t === null ? hover !== null : hover === null || !samePos(t, hover)) hover = t;
});
canvas.addEventListener("pointerleave", () => { hover = null; });
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const p = canvasPoint(e);
  const t = view.screenToTile(state, p.x, p.y);
  if (t !== null) clickTile(t);
});
addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    endTurn();
  } else if (e.code === "Tab") {
    e.preventDefault();
    cycleSelection();
  }
});

// Debug handle for the console and automated checks (.claude/skills/verify-game).
declare global {
  interface Window {
    __game?: {
      readonly state: GameState;
      readonly initial: GameState;
      readonly log: readonly Action[];
      /** The party unit selected for commands in combat (input state, not game state). */
      readonly selected: string | null;
      dispatch: (action: Action) => void;
      tileToScreen: (p: Pos) => { x: number; y: number };
      /** Where each unit is drawn right now (fractional tiles mid-step), keyed by id. */
      drawn: () => Record<string, Pos>;
      /** Re-applies an action log to the starting state, for determinism checks. */
      replay: (actions: readonly Action[]) => GameState;
    };
  }
}
window.__game = {
  get state() { return state; },
  initial,
  get log() { return log; },
  get selected() { return selected; },
  dispatch: (a) => { dispatch(a); },
  tileToScreen: (p) => view.tileToScreen(p),
  drawn: () => Object.fromEntries(state.units.map((u) => [u.id, view.drawnPos(u, performance.now())])),
  replay: (actions) => actions.reduce(apply, initial),
};

view.resize();
addEventListener("resize", () => view.resize());
requestAnimationFrame(frame);
