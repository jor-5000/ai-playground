# ai-playground

A tiny tile-based 2D game for the browser, served by GitHub Pages:
https://jor-5000.github.io/ai-playground/

## Controls
- **Move:** WASD / arrow keys, or hold mouse/finger where you want to walk
- **Interact (open doors):** E or Space, or tap the door when you're next to it

## Structure
- `src/tiles.ts` – tile types (solid / interactable) and the ASCII legend
- `src/level.ts` – level grid, rendering, and the starter layout
- `src/player.ts` – float-position movement with tile collision
- `src/input.ts`, `src/main.ts` – input, camera, game loop
- `public/` – static files copied as-is into the build (art assets)

## Development
TypeScript + [Vite](https://vite.dev). Requires Node 22+.

```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # typecheck + production build into dist/
```

Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Assets
[Micro Roguelike](https://kenney.nl/assets/micro-roguelike) by Kenney, CC0 – see `public/assets/kenney_micro-roguelike/License.txt`.
