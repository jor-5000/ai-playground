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
  the deploy (the live site keeps the previous version), so run `npm run build`
  before committing.
- After a gameplay, rendering or build change, check it in a real browser with the
  `verify-game` skill and look at the screenshots. After pushing, check the live site
  with `--target live`.
- Build only what the spec or the user asks for. Ask before adding anything else
  (menus, scores, UI, new mechanics).

## Commands

```bash
npm install
npm run dev        # dev server with hot reload
npm run build      # tsc --noEmit + vite build into dist/
```

In cloud sessions, npm can't reach registry.npmjs.org directly; run npm through
the proxy: `env NO_PROXY= no_proxy= npm_config_noproxy= npm install`.

## Architecture (throwaway prototype)

The current code and art are an early test, to be replaced wholesale when the build
starts. Don't treat them as a model for the real game.

- Tile grid world; characters move in floating-point pixels (1 tile = 8 px).
- `src/tiles.ts`: `TILE_TYPES` registry (`solid`, `sprite` or autotile function,
  optional `interact`) and the ASCII `LEGEND`. Add a new tile type here.
- `src/level.ts`: `Level` grid (`null` = void, solid and not drawn) and ASCII layouts.
- `src/player.ts`: axis-separated AABB collision against solid tiles; 6×6 hitbox.
- `src/input.ts`: keyboard (WASD/arrows, E/Space) and pointer (hold to walk, tap to interact).
- `src/main.ts`: canvas, integer pixel scaling, camera, game loop; exposes `window.__game`.
- Opened doors become floor (`level.set(x, y, "floor")`).
- Sprite IDs and the art: see the `tileset` skill.

## Conventions

- Strict TypeScript (`noUncheckedIndexedAccess` on). No `any`.
- No runtime dependencies; keep the game framework-free unless agreed otherwise.
- Static files go in `public/` (served as-is under the `/ai-playground/` base path).
  Build asset URLs with `import.meta.env.BASE_URL`, never a leading `/`.
- Art: Kenney Micro Roguelike, CC0 (`public/assets/kenney_micro-roguelike/`).
