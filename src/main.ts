import { apply, planRoute, type Action } from "./core/actions";
import { samePos, type Pos } from "./core/grid";
import { stepCost } from "./core/path";
import { leader, type GameState } from "./core/state";
import { View, type Preview } from "./render/view";
import { DEFAULT_SCENARIO, findScenario } from "./scenarios";
import { buildState } from "./scenarios/types";

// Presentation timing, not rules: how long one step of walking takes on screen.
const MS_PER_STEP_COST = 100; // straight step 200 ms, diagonal 300 ms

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

let nextStepAt = 0;
let hover: Pos | null = null;
let preview: Preview = { hover: null, path: null };
let previewFor: { state: GameState; hover: Pos | null } | null = null;

function dispatch(action: Action, now = performance.now()): void {
  const before = state;
  state = apply(state, action);
  if (state === before) return;
  log.push(action);
  const lb = leader(before).pos, la = leader(state).pos;
  const duration = samePos(lb, la) ? MS_PER_STEP_COST * 2 : stepCost(lb, la) * MS_PER_STEP_COST;
  view.sync(state, now, () => duration);
  if (action.type === "advance") nextStepAt = now + duration;
}

function updatePreview(): void {
  if (previewFor && previewFor.state === state && previewFor.hover === hover) return;
  previewFor = { state, hover };
  preview = { hover, path: hover ? planRoute(state, hover) : null };
}

function frame(now: number): void {
  if (state.destination !== null && now >= nextStepAt) dispatch({ type: "advance" }, now);
  updatePreview();
  view.draw(state, now, preview);
  requestAnimationFrame(frame);
}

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
  if (t === null) return;
  const walking = state.destination !== null;
  dispatch({ type: "travelTo", to: t });
  // Starting from standstill, take the first step now; mid-walk, keep the current rhythm.
  if (!walking) nextStepAt = performance.now();
});

// Debug handle for the console and automated checks (.claude/skills/verify-game).
declare global {
  interface Window {
    __game?: {
      readonly state: GameState;
      readonly initial: GameState;
      readonly log: readonly Action[];
      dispatch: (action: Action) => void;
      tileToScreen: (p: Pos) => { x: number; y: number };
      /** Re-applies an action log to the starting state, for determinism checks. */
      replay: (actions: readonly Action[]) => GameState;
    };
  }
}
window.__game = {
  get state() { return state; },
  initial,
  get log() { return log; },
  dispatch: (a) => dispatch(a),
  tileToScreen: (p) => view.tileToScreen(p),
  replay: (actions) => actions.reduce(apply, initial),
};

view.resize();
addEventListener("resize", () => view.resize());
requestAnimationFrame(frame);
