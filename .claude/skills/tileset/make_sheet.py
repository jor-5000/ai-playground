#!/usr/bin/env python3
"""Render the tilesheet enlarged with each tile's sprite ID printed above it.

Usage: python3 .claude/skills/tileset/make_sheet.py [OUT.png]
Default output: .claude/skills/tileset/sheet_labeled.png (requires Pillow).
"""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
SHEET = os.path.join(REPO, "public/assets/kenney_micro-roguelike/Tilemap/colored_tilemap_packed.png")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "sheet_labeled.png")

S, COLS, ROWS = 8, 16, 10
ZOOM, PAD = 6, 14

im = Image.open(SHEET).convert("RGBA")
cell = S * ZOOM + PAD
out = Image.new("RGBA", (COLS * cell, ROWS * cell), (40, 40, 40, 255))
draw = ImageDraw.Draw(out)
for r in range(ROWS):
    for c in range(COLS):
        tile = im.crop((c * S, r * S, c * S + S, r * S + S)).resize((S * ZOOM, S * ZOOM), Image.NEAREST)
        x, y = c * cell, r * cell + PAD
        out.paste(tile, (x, y), tile)
        draw.text((x, y - PAD + 1), str(r * COLS + c), fill=(255, 255, 0, 255))
out.save(OUT)
print(OUT)
