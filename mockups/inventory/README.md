# Inventory mock-ups

Design exploration for the inventory screen (the user found the first version hard to use).
Not part of the game build: Vite only ships the root `index.html` and `public/`.

- `index.html`: the idea checklist, published as a private claude.ai page:
  https://claude.ai/artifact/DaaTZPCcrsLFsDYxE87Pbo (slug `65ddd3d6-b0b9-4dfb-96f1-c6b01c5ba7ba`).
  Ideas and decisions live in the page's database, collection `ideas`, one document per idea:
  `{ id, text, round, n, status: open | accepted | rejected, reason, archived }`. Read them with
  the artifact db tools. "Generate more" asks Claude in the page for 20 new ideas, then
  archives the rejected ones.
- Next: once 40 ideas are accepted, one standalone mock-up page per accepted idea goes in
  this folder, each with callout bubbles and arrows on its distinctive feature.
