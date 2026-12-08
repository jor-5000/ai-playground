---
name: tileset
description: Sprite ID catalog for the Kenney Micro Roguelike tilesheet used by the game - which index is floor, walls, doors, characters, monsters, items, UI and water - plus a labeled reference image. Use whenever choosing or changing a sprite, adding a tile type, entity or item, or debugging the wall autotiler.
---

# Tileset: Kenney Micro Roguelike (CC0)

- Sheet: `public/assets/kenney_micro-roguelike/Tilemap/colored_tilemap_packed.png`
- 8×8 px tiles, 16 columns × 10 rows, **sprite ID = row × 16 + column** (0–159).
- Loaded and drawn by `src/assets.ts` (`drawSprite(ctx, id, x, y, flipX)`).
- Every tile has an opaque background `rgb(34, 35, 35)`; `assets.ts` keys it to
  transparent and the canvas is cleared to the same colour, so sprites layer cleanly.

**Before picking a sprite, Read `sheet_labeled.png`** (in this folder): the whole sheet
enlarged with IDs. Names below marked `?` are best guesses from 8 px art; confirm on the
image. Regenerate the image with `python3 .claude/skills/tileset/make_sheet.py`.

## Currently used by the game

| ID | Use | Where |
|---|---|---|
| 17 | floor (blank) | `TILE_TYPES.floor` |
| 1, 64, 65, 16, 50 | wall autotile: face, left cap, right cap, vertical line on left / right edge | `wallSprite()` in `src/tiles.ts` |
| 36 | wooden door in frame | `TILE_TYPES.door` |
| 92, 122 | chest closed / opened (122 is an open chest or bag — closest open-lid sprite in the sheet) | `TILE_TYPES.chest`, `chestOpen` |
| 4 | player | `src/player.ts` |

## Catalog

**Walls, thin style** (the one in use). Light line = top of wall; grey band = front face.
- 0, 3: face with the vertical line continuing up on the left / right edge
- 1, 35: horizontal face; 32: face with corner nub · 66, 67, 82, 83: brick-face variants
- 64, 65: face with rounded left / right end cap
- 16: vertical line, left edge · 19, 50: vertical line, right edge · 48, 49, 51: vertical variants with junction nubs
- 80, 81: T-junction faces
- 2: open arch / doorway · 34: arch with portcullis · 37: empty doorframe
- 18, 33: wall with window / grille · 52, 53: stairs (down?, up?)

**Walls, thick style** (alternative set, unused): 144–153 (corners 144/147, face 145,
arch 146/152, column 148, window 151).

**Doors**: 36 wooden door · 38 boarded-up door · 39 locked door (padlock) · 75, 76 dark-red doors · 77 wooden door, upright?

**Floor & ground**: 17 blank · 68 dark speckle / rubble · 69 grass tuft · 59, 60, 61 grate / pit edge? · 154 manhole / pit?

**Characters (humanoid)**: 4 orange adventurer · 5 armored knight · 6 armored warrior ·
7 barbarian (green shirt) · 8 robed monk / priest · 9 brute, arms raised · 10 skeleton ·
11 orc (green) · 14 rogue / woman? · 15 horned viking

**Monsters / animals**: 12 red crab · 13 cyclops / eye beast · 20 green snake · 21 dog / fox ·
22 grey ghost-bird? · 23 brown spider · 24 green slime · 25 bat / gargoyle · 26 turtle ·
27 red beetle · 28 treant · 42 grey golem / armor?

**Nature**: 84 pine tree · 85 round tree · 86 pair of saplings · 87 palm tree

**Furniture & props**: 29 stone pillar · 30 small statue / rock? · 31 hanging red banner ·
40 barrel · 41 pot / cauldron · 44 wooden fence · 45 broken fence · 46 metal fence ·
47 red flag · 54 round table · 55 long table · 56 stool · 57 round shield / barrel top? ·
62 bed · 78, 79 cart / machine? · 91 ladder · 92 treasure chest · 93 gate / gallows? ·
107 water bucket / well · 117, 119 houses · 118 castle tower · 120 cross grave ·
121 tombstone · 122 bag / chest · 136 campfire · 137 small fire

**Items & weapons**: 43 pickaxe · 58 club / torch · 70 sword · 71 axe · 72 bow ·
73 spear / staff · 74 trident · 88 orb / coin · 89 ring · 90 key · 103–106 shields ·
133 wand / fire staff · 134 dynamite? · 135 red potion · 138 hammer / pick?

**Effects**: 128 sparkle / eye? · 129 green portal · 130 fire ring / crescent ·
131 explosion · 132 sparkles

**UI**: 63 speech bubble · 96–98 frames (filled / empty) · 99, 115 arrows ·
100 heart empty · 101 heart half · 102 heart full · 112 token / button? ·
113 bar segment · 114 bent arrow · 116 alert (!)

**Water**: 94, 95, 108–111, 123–127, 139–143, 155–159: water body, shores and river
pieces. Work out the autotile mapping from `sheet_labeled.png` before using them.

## Gotchas

- Sprites face right; mirror with `drawSprite(..., flipX = true)` for left (the player does).
- Wall pieces are thin lines on one edge of the cell, not full blocks. `wallSprite()`
  puts vertical lines on the walkable side so art matches collision; keep that rule
  when you add pieces.
- Door 36 includes side frame lines, so it reads best inside horizontal walls.
- Kenney's own example map: `public/assets/kenney_micro-roguelike/Sample.png`.
