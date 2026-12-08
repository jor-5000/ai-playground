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
node .claude/skills/verify-game/verify.cjs --target dist --out /tmp/verify --steps "wait:500;shot:start"
```

- `--target dist` serves the local `dist/` build under `/ai-playground/`, exactly
  as GitHub Pages does (no server process needed). Always `npm run build` first.
- `--target live` loads https://jor-5000.github.io/ai-playground/ — use it after
  a push to confirm the deploy (allow ~1 min for the Actions workflow).
- `--out` is where screenshots go. Put it in the scratchpad, not in the repo.
- Exit code 1 = the page logged errors or a request failed; the output lists them.

## Steps

Semicolon-separated, run in order:

| Step | Effect |
|---|---|
| `wait:MS` | sleep |
| `hold:KEY:MS` | hold a key, e.g. `hold:KeyD:800` walks right for 0.8 s |
| `press:KEY` | tap a key; `press:KeyE` interacts |
| `tile:X:Y` | click world tile (X, Y) — taps a door if the player is in reach |
| `click:X:Y` | click a screen pixel (viewport 900×600) |
| `shot:NAME` | screenshot to `OUT/NAME.png` |
| `eval:EXPR` | print a JS expression evaluated in the page |

`eval` sees `window.__game = { level, player, tileToScreen }` (set up in
`src/main.ts`). Useful expressions:

- `__game.player.x` / `__game.player.y` — hitbox top-left, world pixels (1 tile = 8 px)
- `__game.level.get(9, 4)` — tile type at (9, 4), e.g. `"door"` or `"floor"`
- `__game.level.spawn`

## A good check

Assert on state, not only pixels. Example for "opening a door turns it into floor"
in `LEVEL_1` (spawn at (4,3), door at (9,4)):

```bash
node .claude/skills/verify-game/verify.cjs --target dist --out /tmp/verify --steps \
"wait:300; eval:__game.level.get(9, 4); hold:KeyS:170; hold:KeyD:1500; shot:at-door;
 press:KeyE; eval:__game.level.get(9, 4); hold:KeyD:1200; shot:through; eval:__game.player.x;
 tile:13:4; eval:__game.level.get(13, 4)"
```

Expect `"door"` → `"floor"` for the first door, then `player.x` = `98`: the player
crossed the corridor and is stopped flush against the second door at (13, 4)
(`13*8 - 6`, hitbox width 6). Tapping that door with `tile:13:4` turns it to `"floor"`.
Movement is 48 px/s, so `hold` durations translate to roughly `ms * 0.048` pixels.

Level layouts change — read `src/level.ts` for current coordinates rather than
trusting the example above.

## Notes

- Playwright and Chromium are preinstalled in cloud sessions; `require("playwright")`
  works from any directory. Don't `npm install playwright`.
- Don't start a local HTTP server for this; the script serves files itself.
- On a phone-sized screen the camera scales differently; add a viewport option to
  the script if a change is layout-sensitive.
