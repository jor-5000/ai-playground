// Loads the Kenney Micro Roguelike tilesheet (CC0) and exposes a sprite drawer.
// Tiles in the sheet have an opaque dark background; we key it out so sprites
// can be layered over other tiles. The canvas is cleared to the same colour,
// so empty floor still looks identical to the original art.

export const TILE = 8; // source tile size in pixels
const SHEET_COLS = 16;
const SHEET_URL = "assets/kenney_micro-roguelike/Tilemap/colored_tilemap_packed.png";
export const BG_COLOR = "rgb(34, 35, 35)";
const KEY = [34, 35, 35];

let sheet = null;

export async function loadAssets() {
  const img = new Image();
  img.src = SHEET_URL;
  await img.decode();

  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i] === KEY[0] && px[i + 1] === KEY[1] && px[i + 2] === KEY[2]) px[i + 3] = 0;
  }
  ctx.putImageData(data, 0, 0);
  sheet = c;
}

// Draw sprite `id` (index into the 16x10 sheet) at integer world position.
export function drawSprite(ctx, id, x, y, flipX = false) {
  const sx = (id % SHEET_COLS) * TILE;
  const sy = Math.floor(id / SHEET_COLS) * TILE;
  if (flipX) {
    ctx.save();
    ctx.translate(x + TILE, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, TILE, TILE, 0, 0, TILE, TILE);
    ctx.restore();
  } else {
    ctx.drawImage(sheet, sx, sy, TILE, TILE, x, y, TILE, TILE);
  }
}
