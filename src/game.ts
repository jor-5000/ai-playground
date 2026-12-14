import { apply, planRoute, type Action } from "./core/actions";
import { assessAttack, weaponsOf } from "./core/attack";
import { apOf, canAct, canAttack, combatPath, isStanding, nextEnemyMove } from "./core/combat";
import type { WeaponId } from "./core/rules";
import { samePos, type Pos } from "./core/grid";
import { pathCost, reachable } from "./core/path";
import { leader, unitAt, unitById, type GameState, type Unit } from "./core/state";
import type { Place } from "./core/inventory";
import { CameraPad } from "./render/camera-pad";
import { Hud } from "./render/hud";
import { InventoryScreen } from "./render/inventory-screen";
import { TuningPanel } from "./render/tuning-panel";
import { attackText, NO_PREVIEW, View, type AttackPreview, type OddsBadge, type Preview } from "./render/view";
import { buildState, type ScenarioDef } from "./scenarios/types";
import { readTuning, resolve, withOverrides, writeTuning, type KeyValueStore } from "./tuning/store";
import type { Tree } from "./tuning/tree";

/** Pause after each enemy's move so the turn can be followed. */
const ENEMY_PAUSE_MS = 250;
/** Pause after the party's last possible move before the turn ends by itself. */
const AUTO_END_PAUSE_MS = 400;
/** How long the victory notice stays up. */
const NOTICE_MS = 2500;

/** Starts `scenario` (main.ts picks it from the URL). */
export function startGame(scenario: ScenarioDef): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#game");
  if (!canvas) throw new Error("Missing #game canvas");

  // Tuned numbers (the debug panel) persist in the browser and apply from the start.
  const storage: KeyValueStore | null = (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })();
  const stored = readTuning(storage);
  let tuning = stored.tuning;
  let tuned = resolve(scenario, tuning);
  /** What this run of the scenario started with: restart-only changes wait until they differ from it. */
  const startedWith = tuned.values;

  const initial = buildState(scenario, tuned.values.rules, tuned.values.scenario);
  let state: GameState = initial;
  const log: Action[] = [];
  const view = new View(canvas);
  view.walkMsPerTile = tuned.values.display.walkMsPerTile;

  // Input-only state: which party unit the player is commanding in combat. Not part of the
  // game state, because it changes nothing in the rules.
  let selected: string | null = null;
  /** Party units switched to their melee fallback (input state: which weapon a click uses). */
  const meleeMode = new Set<string>();
  let modeVersion = 0;

  let nextStepAt = 0;
  let nextEnemyAt = 0;
  let autoEndAt: number | null = null;
  let hover: Pos | null = null;
  let preview: Preview = NO_PREVIEW;
  let previewFor: { state: GameState; hover: Pos | null; selected: string | null; mode: number } | null = null;
  /** What the HUD shows: the fight stays up until its last moves have played out on screen. */
  let hudState: GameState = state;
  /** A message shown over the map for a while once the moves before it have played out. */
  let notice: { text: string; from: number; until: number } | null = null;

  function dispatch(action: Action, now = performance.now(), paths?: ReadonlyMap<string, readonly Pos[]>): boolean {
    const before = state;
    state = apply(state, action);
    if (state === before) return false;
    log.push(action);
    view.sync(state, now, paths);
    if (state.events.length > 0) view.play(state, state.events, now);
    if (state.events.some((e) => e.type === "victory")) {
      const from = view.animationsEnd();
      notice = { text: "Victory", from, until: from + NOTICE_MS };
    }
    if (action.type === "advance") {
      // The leader's next step starts when this one ends on screen.
      nextStepAt = now + view.walkDuration(leader(before).pos, leader(state).pos);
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
    // Not while the player is looking through the inventory: they may be about to use it.
    if (state.combat?.side !== "party" || view.animating(now) || inventory.isOpen) return;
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
    if (
      previewFor && previewFor.state === state && previewFor.hover === hover && previewFor.selected === selected &&
      previewFor.mode === modeVersion
    ) return;
    previewFor = { state, hover, selected, mode: modeVersion };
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
    const reach = reachable(state.map, state.rules.movement, unit.pos, ap, (p) => unitAt(state, p) !== undefined).map((r) => r.pos);
    // Hovering a unit shows no path: a party unit is to select, a hostile to attack.
    const onUnit = hover !== null ? unitAt(state, hover) : undefined;
    const path = hover && !onUnit ? combatPath(state, unit.id, hover) : null;
    const cost = path ? pathCost(state.rules.movement, unit.pos, path) : null;
    const affordable = cost !== null && cost <= ap;
    // The odds against every hostile from where the unit would stand.
    const from = path && path.length > 0 && affordable ? hover! : unit.pos;
    const apThere = ap - (from === unit.pos ? 0 : cost ?? 0);
    preview = {
      hover: onUnit ? null : hover,
      path,
      cost,
      affordable,
      selected: unit.id,
      reach,
      attack: onUnit?.faction === "hostile" && isStanding(onUnit) ? attackPreview(unit, onUnit) : null,
      odds: oddsFrom(unit, from, apThere),
    };
  }

  /** The weapon a click on a hostile attacks with: the unit's own, or its melee fallback. */
  function weaponFor(u: Unit): WeaponId {
    if (!meleeMode.has(u.id)) return u.weapon;
    return weaponsOf(state.rules, u).find((w) => state.rules.weapons[w].melee) ?? u.weapon;
  }

  function attackPreview(attacker: Unit, target: Unit): AttackPreview {
    const weapon = weaponFor(attacker);
    const a = assessAttack(state, attacker, target, attacker.pos, weapon);
    const tone = a.blocker ? "blocked" : a.rating;
    const modifiers = a.blocker ? [] : [...a.modifiers];
    if (a.weapon.subdues && target.kind === "human") modifiers.push("subdues");
    return {
      attacker: attacker.id,
      target: target.id,
      tone,
      text: attackText(tone, a.blocker, a.weapon),
      modifiers: [a.weapon.name, ...modifiers],
      cost: a.weapon.apCost,
      affordable: a.blocker === null && apOf(state, attacker.id) >= a.weapon.apCost,
    };
  }

  function oddsFrom(unit: Unit, from: Pos, apThere: number): OddsBadge[] {
    const out: OddsBadge[] = [];
    const weapon = weaponFor(unit);
    for (const h of state.units) {
      if (h.faction !== "hostile" || !isStanding(h)) continue;
      const a = assessAttack(state, unit, h, from, weapon);
      if (a.blocker === null) out.push({ target: h.id, tone: a.rating, affordable: apThere >= a.weapon.apCost });
    }
    return out;
  }

  function runEnemyTurn(now: number): void {
    if (state.combat?.side !== "hostile" || now < nextEnemyAt || view.animating(now)) return;
    const move = nextEnemyMove(state);
    const paths = move && move.path.length > 0 ? new Map([[move.unitId, move.path]]) : undefined;
    dispatch({ type: "enemyAct" }, now, paths);
    nextEnemyAt = Math.max(now, view.animationsEnd()) + ENEMY_PAUSE_MS;
  }

  function frame(now: number): void {
    if (!state.combat && state.destination !== null && now >= nextStepAt) dispatch({ type: "advance" }, now);
    autoEndTurn(now);
    runEnemyTurn(now);
    updatePreview();
    view.draw(state, now, preview);
    const settled = !view.animating(now);
    if (state.combat || settled) hudState = state;
    hud.update(hudState, selected, {
      melee: meleeMode,
      notice: notice && now >= notice.from && now < notice.until ? notice.text : null,
      gameOver: state.outcome === "defeat" && settled,
    });
    inventory.update(state, state.combat ? selected : null);
    view.setBottomInset(hud.coveredBottom(), "hud");
    tuningPanel.setBottom(hud.coveredBottom());
    cameraPad.update(now);
    requestAnimationFrame(frame);
  }

  function endTurn(): void {
    if (dispatch({ type: "endTurn" })) nextEnemyAt = performance.now() + ENEMY_PAUSE_MS;
  }

  function reload(unitId = selected): void {
    if (unitId === null || view.animating(performance.now())) return;
    dispatch({ type: "reload", unitId });
  }

  /** Switches a party unit between its own weapon and its melee fallback. */
  function switchWeapon(unitId = selected): void {
    if (unitId === null) return;
    if (meleeMode.has(unitId)) meleeMode.delete(unitId);
    else meleeMode.add(unitId);
    modeVersion++;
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
    if (clicked?.faction === "hostile") {
      const me = unitById(state, selected);
      const weapon = me ? weaponFor(me) : null;
      if (me && weapon && canAttack(state, me, clicked, weapon)) {
        dispatch({ type: "attack", unitId: selected, targetId: clicked.id, weapon });
      }
      return;
    }
    const path = combatPath(state, selected, t);
    if (path) dispatch({ type: "move", unitId: selected, to: t }, performance.now(), new Map([[selected, path]]));
  }

  const hud = new Hud(document.querySelector<HTMLElement>("#hud")!, {
    onEndTurn: endTurn,
    onSelect: select,
    onReload: (id) => reload(id),
    onSwitchWeapon: (id) => switchWeapon(id),
    onOpenInventory: (place) => toggleInventory(true, place),
    onRestart: () => location.reload(),
  });
  const inventoryButton = document.querySelector<HTMLButtonElement>("#inventory-button")!;
  const inventory = new InventoryScreen(document.querySelector<HTMLElement>("#inventory")!, {
    onAction: (a) => {
      // In combat, wait for the last move to play out, like a click on the map.
      if (state.combat && view.animating(performance.now())) return;
      dispatch(a);
    },
    onClose: () => toggleInventory(false),
  });

  /** Opens or closes the inventory screen (optionally on the item at `place`). */
  function toggleInventory(open = !inventory.isOpen, place: Place | null = null): void {
    inventory.show(open, place);
    inventoryButton.classList.toggle("on", open);
  }
  inventoryButton.addEventListener("click", () => toggleInventory(true));

  const cameraPad = new CameraPad(document.querySelector<HTMLElement>("#camera-pad")!, view);

  /**
   * The player changed the tuning: store it, then apply what can apply now. Rules go into the
   * game through the logged `setRules` action; the walking speed is display only. Party stats,
   * kind stats and ammo wait for a restart.
   */
  function retune(overrides: Tree): void {
    const checked = resolve(scenario, withOverrides(tuning, scenario, overrides));
    tuning = withOverrides(tuning, scenario, checked.overrides);
    tuned = resolve(scenario, tuning);
    writeTuning(storage, tuning);
    view.walkMsPerTile = tuned.values.display.walkMsPerTile;
    if (JSON.stringify(tuned.values.rules) !== JSON.stringify(state.rules)) {
      dispatch({ type: "setRules", rules: tuned.values.rules });
    }
    tuningPanel.showNotice(checked.dropped.length > 0 ? ["Ignored:", ...checked.dropped] : []);
    tuningPanel.update(tuned, startedWith, partyNames);
  }

  const partyNames = Object.fromEntries(state.units.map((u) => [u.id, u.name]));
  const tuningPanel = new TuningPanel(
    document.querySelector<HTMLElement>("#tuning")!,
    document.querySelector<HTMLButtonElement>("#tune-button")!,
    { onChange: retune, onRestart: () => location.reload() },
  );
  tuningPanel.update(tuned, startedWith, partyNames);
  const loadProblems = [...(stored.problem ? [stored.problem] : []), ...tuned.dropped];
  if (loadProblems.length > 0) {
    console.warn("Tuning: ignored stored settings", loadProblems);
    tuningPanel.showNotice(["Some stored settings were ignored:", ...loadProblems]);
    tuningPanel.toggle(true);
    // Store the cleaned-up version, so the notice doesn't come back every load.
    if (tuned.dropped.length > 0) writeTuning(storage, withOverrides(tuning, scenario, tuned.overrides));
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
    if (t !== null) clickTile(t);
  });
  addEventListener("keydown", (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (e.code === "Backquote" && !(target instanceof HTMLTextAreaElement)) {
      e.preventDefault();
      tuningPanel.toggle();
      return;
    }
    // Typing in the tuning panel (or using its buttons) isn't playing the game.
    if (target?.closest("#tuning")) return;
    if (e.code === "KeyI") {
      toggleInventory();
      return;
    }
    if (e.code === "Escape" && inventory.isOpen) {
      toggleInventory(false);
      return;
    }
    // Space or Enter on a focused inventory button presses it; it doesn't end the turn.
    if (target?.closest("#inventory") && (e.code === "Space" || e.code === "Enter")) return;
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      endTurn();
    } else if (e.code === "Tab") {
      e.preventDefault();
      cycleSelection();
    } else if (e.code === "KeyR") {
      reload();
    } else if (e.code === "KeyQ") {
      switchWeapon();
    }
  });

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
}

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
