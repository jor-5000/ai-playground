# ai-playground

A 2D tile-based post-apocalyptic RPG for the browser: turn-based tactical combat,
inventory management, NPC conversations. TypeScript + Vite, deployed to GitHub Pages:
https://jor-5000.github.io/ai-playground/

**The spec is the source of truth for what the game does:** `docs/spec/core-systems.md`.
Read it before designing or building any game system. Its "Parked" list is undecided:
bring those to the user rather than deciding them.

## Workflow rules

- **Push straight to `main`.** No branches or pull requests unless asked.
- Every push to `main` deploys via `.github/workflows/deploy.yml`. A type error fails
  the deploy (the live site keeps the previous version), and so does a failing test:
  run `npm test` and `npm run build` before committing.
- After a gameplay, rendering or build change, check it in a real browser with the
  `verify-game` skill and look at the screenshots. After pushing, check the live site
  with `--target live`.
- Build only what the spec or the user asks for. Ask before adding anything else
  (menus, scores, UI, new mechanics).

## Commands

```bash
npm install
npm run dev        # dev server with hot reload
npm test           # unit tests (Vitest)
npm run build      # tsc --noEmit + vite build into dist/
```

In cloud sessions, npm can't reach registry.npmjs.org directly; run npm through
the proxy: `env NO_PROXY= no_proxy= npm_config_noproxy= npm install`.

## Architecture

Build order and progress: `docs/plan.md`.

- `src/core/`: the rules, as a **pure core**. `GameState` (`state.ts`) is plain
  JSON-serialisable data; every change goes through `apply(state, action)` in
  `actions.ts`, which lists every action. No randomness, clock, DOM or drawing in here.
  Exploring is `explore.ts` (real-time walking is a stream of `advance` actions the game
  loop dispatches); turn-based fights are `combat.ts` (attack resolution and the odds rating in `attack.ts`).
  The inventory (shared pool, weapon and quick slots) is data in `inventory.ts`; the actions
  that move and use items are in `items.ts`.
  An action's visible results (hits, misses, fled, victory) are in `state.events`, for the
  screen to play. Every tunable number is in `state.rules` (type and `DEFAULT_RULES` in
  `rules.ts`): read numbers from the state, never from `DEFAULT_RULES` directly. The
  `setRules` action changes them mid-game, so tuned games still replay exactly.
- `src/render/`: the only code that knows screen coordinates. `view.ts` draws the canvas
  (camera, pointer → tile, animations); `hud.ts` is the DOM overlay for combat;
  `inventory-screen.ts` is the inventory (I key);
  `camera-pad.ts` is the on-screen camera pad shown on touch devices when the map
  overflows; `tuning-panel.ts` is the debug tuning drawer. Flat top-down, solid-colour
  placeholders.
- `src/scenarios/`: test scenarios as typed data (ASCII layout + units), loaded by
  `?scenario=<id>` (`dog-pack`, `firefight`). Without one, the page opens on a scenario menu
  (`render/menu.ts`) listing `SCENARIOS` in `scenarios/index.ts`: register new ones there,
  with a one-line `summary`.
- `src/tuning/`: the debug tuning (a user request, to adjust numbers while playing).
  `schema.ts` lists what's tunable and its limits (`FIELDS`: a new tunable number needs an
  entry there, or the panel shows it read-only); `store.ts` keeps only the changed values in
  `localStorage` (`ai-playground:tuning:v1`), checked against the defaults on load.
  Party stats, kind stats and the starting pool apply on restart; everything else at once.
- `src/main.ts`: the entry; starts the scenario in the URL or shows the menu.
  `src/game.ts`: game loop, input (and the input-only combat selection), paces the enemy
  turn, `window.__game` debug handle.
- `mockups/`: design explorations (HTML pages published as claude.ai artifacts), not part of
  the game build. See the README in each folder.
- Unit tests sit next to the code (`*.test.ts`, Vitest). Numbers that stand in for
  parked design decisions are marked `PLACEHOLDER`.

## Conventions

- Strict TypeScript (`noUncheckedIndexedAccess` on). No `any`.
- No runtime dependencies; keep the game framework-free unless agreed otherwise.
- Static files go in `public/` (served as-is under the `/ai-playground/` base path).
  Build asset URLs with `import.meta.env.BASE_URL`, never a leading `/`.
- No art assets yet: placeholders are drawn in code.
