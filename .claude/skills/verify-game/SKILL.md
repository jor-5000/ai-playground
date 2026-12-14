---
name: verify-game
description: Run the game in headless Chromium to check a change actually works - load the build or the live GitHub Pages site, walk the player around, interact with tiles, take screenshots, read game state, and catch console errors. Use after any gameplay, rendering, or build change, and after deploys.
---

# Verify the game in a real browser

Type-checking proves the code compiles, not that the game works. After a change,
drive the game with `verify.cjs` and **look at the screenshots** (Read the PNGs).

## Run it

```bash
npm run build
node .claude/skills/verify-game/verify.cjs --target dist --query "scenario=dog-pack" \
  --out /tmp/verify --steps "wait:300;shot:start"
```

- `--target dist` serves the local `dist/` build under `/ai-playground/`, exactly
  as GitHub Pages does (no server process needed). Always `npm run build` first.
- `--target live` loads https://jor-5000.github.io/ai-playground/ — use it after
  a push to confirm the deploy (allow ~1 min for the Actions workflow).
- `--query` is appended to the URL: `scenario=<id>` loads a test scenario
  (ids in `src/scenarios/index.ts`). Without it the page shows the scenario menu (links to
  `?scenario=<id>`), and `window.__game` doesn't exist until one is chosen.
- `--device "iPhone 13"` emulates a phone or tablet (any Playwright device name: viewport,
  touch, coarse pointer). Use it for anything layout- or touch-related; the default is a
  900×600 desktop window with a mouse.
- `--out` is where screenshots go. Put it in the scratchpad, not in the repo.
- Exit code 1 = the page logged errors or a request failed; the output lists them.

## Steps

Semicolon-separated, run in order:

| Step | Effect |
|---|---|
| `wait:MS` | sleep |
| `tile:X:Y` | click map tile (X, Y), e.g. to walk the party there |
| `hover:X:Y` | move the pointer over map tile (X, Y), e.g. to see the path preview |
| `idle` | wait until the party stops walking and the last animation ends |
| `holdel:SEL:MS` | press and hold the element matching CSS selector SEL, e.g. `holdel:#camera-pad .pad-right:600` |
| `click:X:Y` | click a screen pixel (viewport 900×600) |
| `hold:KEY:MS` / `press:KEY` | keyboard input |
| `shot:NAME` | screenshot to `OUT/NAME.png` |
| `eval:EXPR` | print a JS expression evaluated in the page |

`eval` sees `window.__game` (defined in `src/main.ts`):

- `__game.state`: the whole game state (plain data, see `src/core/state.ts`),
  e.g. `__game.state.units.map(u => u.pos)`.
- `__game.log`: every action applied so far.
- `__game.replay(log)`: re-applies a log to the starting state. Determinism check:
  `JSON.stringify(__game.replay(__game.log)) === JSON.stringify(__game.state)` must be `true`.
- `__game.dispatch(action)`: apply an action directly (all actions: `src/core/actions.ts`).
- Inventory screen: `press:KeyI` (or the Inventory button) toggles it. Click items with
  `eval:(document.querySelector('#inventory [data-item=medkit]').click(),1)`; the choices are
  `.inv-choices [data-choice]` buttons (disabled when short of AP). Or dispatch `moveItem` /
  `useMedkit` actions directly (see `src/core/actions.ts`).
- Tuning panel: the backtick key (`press:Backquote`) or the Tune button toggles it. Each
  field row has `data-path` (e.g. `rules.weapons.pistol.damage`); set one by assigning the
  input's value and dispatching a `change` event. Tuning lives in `localStorage`
  (`ai-playground:tuning:v1`) and survives `location.reload()` within one run; every run
  starts with empty storage.
- `__game.selected`: the party unit selected for commands in combat.
- In combat: `tile:X:Y` on a party unit selects it, on a hostile attacks it with the
  selected unit, on a floor tile moves the selected unit; `hover:X:Y` on a hostile shows the
  attack preview. `press:Space` ends the turn, `press:KeyR` reloads the selected unit,
  `press:KeyQ` switches it between its gun and melee. Actions dispatched by hand need the
  weapon: `{type:"attack", unitId, targetId, weapon:"pistol"}`. The enemy turn plays out over a few seconds; wait it out
  (`__game.state.combat.side` is back to `"party"` when it's done).
- `__game.drawn()`: where each unit is drawn right now. Mid-walk the moving units must
  show fractional tiles (e.g. `y: 4.55`); whole numbers mid-walk mean animation broke
  and units are jumping tile to tile. Screenshots can't tell these apart.

- `__game.state.events`: what the last action did (hits, misses, fled, victory, defeat).
- Steps are split on `;`, so an `eval` can't contain one. For longer scripts, base64 the
  code and define it once: `eval:(window.bot=new Function(atob('...')),1)`, then
  `eval:bot()`. Dispatching a whole fight in one eval queues every hit text at once: wait
  ~15 s before screenshotting the end.

## A good check

Assert on state, not only pixels. Example for `dog-pack`: walk to (20, 11), then
check positions and determinism.

```bash
node .claude/skills/verify-game/verify.cjs --target dist --query "scenario=dog-pack" \
  --out /tmp/verify --steps "wait:300; hover:20:11; shot:preview; tile:20:11; idle; shot:arrived;
  eval:__game.state.units.slice(0,2).map(u=>u.pos);
  eval:JSON.stringify(__game.replay(__game.log))===JSON.stringify(__game.state)"
```

Expect the leader at `{x:20,y:11}` with the companion on an adjacent tile, and `true`.
Layouts change: read the scenario file for current coordinates.

## Notes

- Playwright and Chromium are preinstalled in cloud sessions; `require("playwright")`
  works from any directory. Don't `npm install playwright`.
- Don't start a local HTTP server for this; the script serves files itself.
