# ai-playground

A tiny tile-based 2D game for the browser, served by GitHub Pages:
https://jor-5000.github.io/ai-playground/

## Controls
- **Move:** WASD / arrow keys, or hold mouse/finger where you want to walk
- **Interact (open doors):** E or Space, or tap the door when you're next to it

## Structure
- `src/tiles.js` – tile types (solid / interactable) and the ASCII legend
- `src/level.js` – level grid, rendering, and the starter layout
- `src/player.js` – float-position movement with tile collision
- `src/input.js`, `src/main.js` – input, camera, game loop

No build step: plain ES modules. To run locally, serve the folder (e.g. `python3 -m http.server`).

## Assets
[Micro Roguelike](https://kenney.nl/assets/micro-roguelike) by Kenney, CC0 – see `assets/kenney_micro-roguelike/License.txt`.
