# Inventory mock-ups

Design exploration for the inventory screen (the user found the first version hard to use).
Not part of the game build: Vite only ships the root `index.html` and `public/`.

- `index.html`: the idea checklist, published as a private claude.ai page:
  https://claude.ai/artifact/DaaTZPCcrsLFsDYxE87Pbo (slug `65ddd3d6-b0b9-4dfb-96f1-c6b01c5ba7ba`).
  Ideas and decisions live in the page's database, collection `ideas`, one document per idea:
  `{ id, text, round, n, status: open | accepted | rejected, reason, archived }`. Read them with
  the artifact db tools. "Generate more" asks Claude in the page for 20 new ideas, then
  archives the rejected ones.
- `gallery/`: the 40 mock-ups, one per accepted idea, published as a private claude.ai page:
  https://claude.ai/artifact/WxaH8pbHs1YUCwuAsPQgDT (slug `f29b6fd8-be62-4171-bc59-5d74954a67c6`).
  - `kit.css` / `kit.js`: the shared look, sample party and pool, UI helpers, and the callout
    engine (bubbles placed in the board's margins, arrows to `[data-a~=name]` targets, states
    switched by buttons, the arrow keys or `#sN`).
  - `mocks-1.js` to `mocks-4.js`: the 40 mock-up definitions (`MOCKS.m01` to `m40`).
  - `build.mjs`: regenerates the 40 page stubs and the gallery `index.html` from its `PAGES`
    list (id, slug, title, idea id, idea text). Run `node build.mjs` after changing that list.
  - `shots.cjs`: renders every state headlessly and reports overlapping or off-board callouts,
    clipped content and console errors; `--thumbs` rewrites `thumbs/`, `--only m01,m02` limits it.
    Run it before republishing.
  - Republish every file except `build.mjs` and `shots.cjs`.
