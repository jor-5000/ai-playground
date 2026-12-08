// Keyboard: WASD / arrows to move, E or Space to interact.
// Pointer (mouse / touch): hold to walk toward the pointer; tap a reachable
// interactable tile to use it.

const keys = new Set();
let interactQueued = false;
const pointer = { down: false, x: 0, y: 0, tapped: null };

export function initInput(canvas) {
  addEventListener("keydown", (e) => {
    if (e.code === "KeyE" || e.code === "Space") {
      if (!e.repeat) interactQueued = true;
      e.preventDefault();
    }
    if (e.code.startsWith("Arrow")) e.preventDefault();
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointer.down = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.tapped = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  const up = () => { pointer.down = false; };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
}

export function moveVector() {
  const x = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const y = (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
  return { x, y };
}

export function consumeInteract() {
  const v = interactQueued;
  interactQueued = false;
  return v;
}

// Screen-space pointer state; `tapped` is returned once per press.
export function pointerState() {
  const tapped = pointer.tapped;
  pointer.tapped = null;
  return { down: pointer.down, x: pointer.x, y: pointer.y, tapped };
}
