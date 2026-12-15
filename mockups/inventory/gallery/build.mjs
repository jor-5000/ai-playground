// Writes one HTML page per mock-up and the gallery index from the list below.
// Run: node build.mjs   (dev-only; the pages themselves need no build step)
import { writeFileSync } from 'node:fs';

// [id, file slug, title, idea id in the checklist, idea text]
export const PAGES = [
  ['m01', 'silhouettes', 'Drag onto the body', 'r1-02', 'All three party members stand side by side as full-body silhouettes, and you drag items straight onto a hand (weapon), the torso (armor) or the belt pouches (quick slots).'],
  ['m02', 'loot-face-off', 'Loot face-off', 'r1-06', 'Looting is a face-off: the container on the left, your pool on the right, and between them a live capacity gauge that previews the slowdown (+1 AP per step, slower walking) for each item before you take it.'],
  ['m03', 'quick-tiles', 'Quick slots first, pool in a drawer', 'r1-07', 'The screen is mostly the six quick slots (two per person) as big tiles along the bottom, and the pool is a searchable drawer that slides up only when you ask for it.'],
  ['m04', 'keep-consider-dump', 'Keep, Consider, Dump', 'r1-09', 'The pool sorts itself into three bins (Keep, Consider, Dump) by value per kilogram, and you overrule it by dragging items between the bins.'],
  ['m05', 'burden-curve', 'Burden curve', 'r1-10', 'A burden curve plots how much slower the party gets at every weight, with a marker for where you are now and a ghost marker for where the item you\'re hovering would put you.'],
  ['m06', 'capacity-by-member', 'Capacity by member', 'r1-14', 'Though the pool is shared, a stacked bar splits the party\'s capacity by who provides it, so you see what each member\'s strength adds and what you\'d lose if someone were knocked out or left.'],
  ['m07', 'compare-on-hover', 'Compare on hover', 'r1-15', 'Hovering any weapon or armor in the pool shows a side-by-side delta card against what each character has equipped (damage, range, magazine, weight), with up and down arrows.'],
  ['m08', 'ap-bar-queue', 'Item actions on the AP bar', 'r1-16', 'In combat, inventory actions queue on the acting character\'s AP bar as coloured segments, showing what\'s left for moving and shooting before you commit.'],
  ['m09', 'radial-menu', 'Radial menu on the map', 'r1-18', 'Right-clicking a character on the map opens a radial menu of their weapon and two quick slots, so most item use in combat never opens a screen at all.'],
  ['m10', 'stashes', 'Drops become stashes', 'r1-19', 'Dropped items become marked caches on the map, and a Stashes tab lists everything you\'ve left behind and where, so dropping means storing, not throwing away.'],
  ['m11', 'pool-tree', 'Guns with their ammo', 'r2-01', 'The pool is a tree: each firearm row has its matching ammo stacks and spare magazines nested beneath it, so loose ammo with no gun to fire it sits alone in an obvious orphan group.'],
  ['m12', 'magazine-bars', 'Magazine bars and Top Up', 'r2-02', 'Every firearm card shows its loaded magazine as one chunky fill bar labelled 12/15 plus a spare-mags count, and a Top Up button refills magazines from loose ammo outside combat.'],
  ['m13', 'gear-and-supplies', 'Gear and Supplies', 'r2-05', 'The pool is split into two fixed columns, Gear (weapons, armor, backpacks) and Supplies (ammo, medkits, salvage), so the screen reads like two plain lists instead of one jumbled pile.'],
  ['m14', 'heal-preview', 'Heal preview on the health strip', 'r2-06', 'A health strip of all three party members runs across the top, and dragging a medkit onto a bar previews the heal as a lighter fill before you let go.'],
  ['m15', 'rank-and-cut-line', 'Rank and cut line', 'r2-09', 'You rank the pool by dragging rows up and down, and a capacity cut line slides through the list showing exactly which lowest-ranked items fall beyond what you can carry unslowed.'],
  ['m16', 'portrait-filter', 'Who can use what', 'r2-12', 'Clicking a character\'s portrait dims every pool item they can\'t use, such as ammo for guns they don\'t hold or armor already outclassed, so you see their usable kit instantly.'],
  ['m17', 'weight-bars', 'Weight bar on every row', 'r2-13', 'Each pool row has a horizontal weight bar whose length matches the item\'s kilograms, so heavy things look heavy at a glance without reading numbers.'],
  ['m18', 'just-found', 'Just found', 'r2-16', 'Items picked up since you last opened the inventory carry a soft \'new\' glow and float to a short Just Found row at the top until you\'ve looked at them.'],
  ['m19', 'context-list', 'Right-click list', 'r2-17', 'Right-clicking any pool item opens a plain context list (Equip on Ana, Quick slot for Ben, Give, Drop), so every action is one menu away without dragging.'],
  ['m20', 'two-numbers', 'Two numbers', 'r2-19', 'The header shows just two large numbers, \'Free before slowdown: 4.1 kg\' and \'Until hard stop: 12.6 kg\', turning capacity into plain remaining amounts.'],
  ['m21', 'colour-tags', 'Colour tags', 'r2-20', 'You can tag pool items with a few player-chosen colour markers like \'trade\', \'spare\' or \'for Ben\', and a tag filter shows one group at a time for planning barter or hand-offs.'],
  ['m22', 'pool-access-stripe', 'Pool access stripe', 'r3-02', 'During combat the pool panel gets one header stripe reading \'Pool access: +5 AP\' and slightly muted colours, while quick slots stay fully bright, so the surcharge is stated once, not repeated on every item.'],
  ['m23', 'swap-on-drop', 'Swap on drop', 'r3-03', 'Dropping a pool item onto an occupied slot swaps them, and the displaced item visibly slides back into its place in the pool list, so nothing ever disappears or needs a separate unequip step.'],
  ['m24', 'category-bar', 'What makes you heavy', 'r3-04', 'One horizontal bar splits the total carried weight by category (ammo, gear, medical, salvage), and clicking a segment filters the pool to that category, showing at a glance what is actually making you heavy.'],
  ['m25', 'inspector', 'Inspector panel', 'r3-05', 'Selecting any item fills a large inspector panel on the right with a big clear illustration, key stats in large type, and its action buttons, keeping the pool list itself lean and uncluttered.'],
  ['m26', 'sortable-table', 'Sortable table', 'r3-06', 'The pool is a plain table with clickable column headers (Name, Type, Count, kg, Total kg), so one click re-sorts by heaviest stack or by type, like a familiar file list.'],
  ['m27', 'drop-targets', 'Targets glow, with reasons', 'r3-07', 'While you drag an item, every valid target glows and invalid ones grey out with a short reason underneath, like \'Ben: wrong ammo\' or \'Pool full: hard limit\', so you never drop blindly.'],
  ['m28', 'combat-side-panel', 'Side panel in combat', 'r3-08', 'In combat the inventory opens as a narrow side panel instead of covering the map, so you can still see which ally stands adjacent before using a medkit on them.'],
  ['m29', 'take-what-fits', 'Take what fits', 'r3-09', 'The loot screen has a \'Take what fits\' button that grabs items from the container in your current priority order until the next one would push you past the slowdown point, then stops.'],
  ['m30', 'double-click', 'Double-click to equip', 'r3-10', 'Double-clicking a pool item sends it to the selected character\'s most sensible slot: a weapon goes to the hand, armor to the body, a medkit to the first empty quick slot.'],
  ['m31', 'density-toggle', 'Density toggle', 'r3-11', 'A density toggle switches the pool between comfortable rows with icons and descriptions and a compact text-only list, so planning sessions and quick checks each get the view that suits them.'],
  ['m32', 'member-tabs', 'One tab per member', 'r3-12', 'Each party member has a tab with their weapon, armor and quick slots shown large at the top and the shared pool beneath, so you equip one person at a time without the other two crowding the screen.'],
  ['m33', 'tile-shelf', 'Tile shelf', 'r3-13', 'The pool is a grid of uniform, generously sized tiles, each with a clear item icon, a count badge and a kg label, giving a visual shelf instead of a text list without any spatial packing.'],
  ['m34', 'last-of-type', 'Last one left', 'r3-14', 'A quick slot tile turns amber when it holds the last medkit or the last magazine of its type, flagging scarcity right where you\'ll reach for it in a fight.'],
  ['m35', 'hotkeys', 'Hotkeys 1 to 6', 'r3-15', 'Each of the six quick slots shows a large hotkey number (1 to 6) in its corner, so in combat you press a key to use an item without opening anything.'],
  ['m36', 'frame-colour', 'Frame colour', 'r3-16', 'The whole screen frame takes one of three plain colours with a single word, Light, Burdened or Stuck, so your encumbrance state reads from the edge of your vision.'],
  ['m37', 'weight-note', 'Weight note at the cursor', 'r3-17', 'After every move, a short note appears briefly near the cursor, such as \'+2.4 kg, now 31.2 of 34\', confirming each action\'s weight effect right where your eyes already are.'],
  ['m38', 'split-drag', 'Shift for half, Ctrl for one', 'r3-18', 'Shift-dragging a stack moves half of it and Ctrl-dragging moves just one, so splitting ammo or medkits between characters needs no number dialog.'],
  ['m39', 'undo-changes', 'Undo changes', 'r3-19', 'Outside combat, a single \'Undo changes\' button restores the inventory exactly as it was when you opened the screen, so you can experiment with equipping freely.'],
  ['m40', 'calibre-colours', 'Calibre colours', 'r3-20', 'Every calibre gets its own consistent colour stripe, shown on each matching gun, magazine and ammo stack, so you match ammunition to weapons by colour anywhere on the screen.'],
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const file = p => `${p[0]}-${p[1]}.html`;
const group = i => `mocks-${Math.floor(i / 10) + 1}.js`;
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">`;

PAGES.forEach((p, i) => {
  const [id, , title, ideaId, idea] = p;
  const n = i + 1, prev = PAGES[(i + PAGES.length - 1) % PAGES.length], next = PAGES[(i + 1) % PAGES.length];
  writeFileSync(file(p), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${n} · ${esc(title)} · inventory mock-up</title>
<meta name="claude:search" content="${esc(`Inventory screen mock-up ${n} of 40 for a turn-based post-apocalyptic RPG: ${title}. ${idea} A dark game screen in the middle of a dotted canvas, with numbered magenta callout bubbles and arrows explaining the distinctive feature.`)}">
${FONTS}
<link rel="stylesheet" href="kit.css">
</head>
<body>
<header class="top">
  <nav class="crumbs"><a href="index.html">All 40 mock-ups</a><b>${n} / 40</b><a href="${file(prev)}">← ${esc(prev[2])}</a><a href="${file(next)}">${esc(next[2])} →</a></nav>
  <h1>${esc(title)}</h1>
  <p class="idea">${esc(idea)} <span title="Idea id in the checklist">(${ideaId})</span></p>
</header>
<main id="app"></main>
<p class="foot">Sample party and items, the same on every mock-up. Ana, Ben and Cass are placeholder names; weights and costs are placeholders taken from the game's current rules.</p>
<script src="kit.js"></script>
<script src="${group(i)}"></script>
<script>mount('${id}')</script>
</body>
</html>
`);
});

writeFileSync('index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Inventory mock-ups</title>
<meta name="claude:search" content="A gallery of forty inventory screen mock-ups for a turn-based post-apocalyptic RPG, one per accepted idea from a design brainstorm. Each card shows a thumbnail of a dark game screen, a number, a short title and the one-sentence idea, and opens a full page with callout bubbles and arrows. A design exploration board, like a UI concept gallery.">
${FONTS}
<link rel="stylesheet" href="kit.css">
<style>
.hero{max-width:1440px;margin:0 auto;padding:28px 20px 8px}
.hero h1{font-size:clamp(32px,4vw,48px);margin:0 0 8px}
.hero p{margin:0;max-width:72ch;color:var(--muted)}
.grid{max-width:1440px;margin:0 auto;padding:18px 20px 40px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:16px}
.card{display:flex;flex-direction:column;background:var(--card);border:2px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;color:var(--ink)}
.card:hover,.card:focus-visible{border-color:var(--mk);outline:none}
.card img{display:block;width:100%;aspect-ratio:1400/860;object-fit:cover;background:#17191b}
.card div{padding:10px 14px 14px}
.card b{display:block;font-size:17px;line-height:1.2}
.card b span{color:var(--mk);margin-right:6px}
.card p{margin:4px 0 0;font-size:14px;line-height:1.4;color:var(--muted)}
</style>
</head>
<body>
<header class="hero">
  <h1>Inventory mock-ups</h1>
  <p>Forty takes on the inventory screen, one for each idea you accepted in the checklist. Every page uses the same party, pool and numbers, so they compare like for like. Open one to see its callouts; pages with several states have buttons, and the arrow keys switch between them.</p>
</header>
<main class="grid">
${PAGES.map((p, i) => `<a class="card" href="${file(p)}"><img src="thumbs/${p[0]}.png" alt="" loading="lazy"><div><b><span>${i + 1}</span>${esc(p[2])}</b><p>${esc(p[4])}</p></div></a>`).join('\n')}
</main>
</body>
</html>
`);
console.log(`wrote ${PAGES.length} pages and index.html`);
