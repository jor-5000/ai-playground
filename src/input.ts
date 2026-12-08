// Keyboard: WASD / arrows to move, E or Space to interact.
// Pointer (mouse / touch): hold to walk toward the pointer; tap a reachable
// interactable tile to use it.

export interface Vec2 { x: number; y: number }

export interface PointerState {
  down: boolean;
  /** Current position, screen (CSS) pixels. */
  x: number;
  y: number;
  /** Where a press started; reported once per press. */
  tapped: Vec2 | null;
}

const keys = new Set<string>();
let interactQueued = false;
const pointer: PointerState = { down: false, x: 0, y: 0, tapped: null };

export function initInput(canvas: HTMLCanvasElement): void {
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
  const up = (): void => { pointer.down = false; };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
}

const held = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);

export function moveVector(): Vec2 {
  return {
    x: held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft"),
    y: held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp"),
  };
}

export function consumeInteract(): boolean {
  const v = interactQueued;
  interactQueued = false;
  return v;
}

export function pointerState(): PointerState {
  const state = { ...pointer };
  pointer.tapped = null;
  return state;
}
