// On-screen camera controls for touch devices: four arrows (hold to pan) and a centre
// button (follow the leader again). Shown only on a touch-first device, and only while the
// map is bigger than the window.

import type { View } from "./view";

/** Panning speed while an arrow is held, in tiles per second. */
const PAN_TILES_PER_SEC = 8;

type Dir = "up" | "down" | "left" | "right";
const VECTORS: Readonly<Record<Dir, readonly [number, number]>> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

/** A touch screen is the main input (phones, tablets), not a mouse. */
const touchFirst = matchMedia("(pointer: coarse)");

export class CameraPad {
  private readonly root: HTMLElement;
  private readonly arrows: Record<Dir, HTMLButtonElement>;
  private readonly centre: HTMLButtonElement;
  private held: Dir | null = null;
  private lastFrame = 0;

  constructor(container: HTMLElement, private readonly view: View) {
    container.innerHTML = `
      <button class="pad-btn pad-up" data-dir="up" aria-label="Pan up">▲</button>
      <button class="pad-btn pad-left" data-dir="left" aria-label="Pan left">◀</button>
      <button class="pad-btn pad-centre" aria-label="Follow the party">◎</button>
      <button class="pad-btn pad-right" data-dir="right" aria-label="Pan right">▶</button>
      <button class="pad-btn pad-down" data-dir="down" aria-label="Pan down">▼</button>`;
    this.root = container;
    const btn = (sel: string): HTMLButtonElement => container.querySelector<HTMLButtonElement>(sel)!;
    this.arrows = { up: btn(".pad-up"), down: btn(".pad-down"), left: btn(".pad-left"), right: btn(".pad-right") };
    this.centre = btn(".pad-centre");

    for (const [dir, el] of Object.entries(this.arrows) as [Dir, HTMLButtonElement][]) {
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        this.held = dir;
        this.lastFrame = performance.now();
      });
      const release = (): void => { if (this.held === dir) this.held = null; };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("lostpointercapture", release);
    }
    this.centre.addEventListener("click", () => view.followLeader());
    // Buttons, not the map underneath, get the touch.
    container.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  /** Call once per frame, after the view has drawn (so it knows the map and window size). */
  update(now: number): void {
    const show = touchFirst.matches && this.view.mapOverflows();
    this.root.hidden = !show;
    // Keep the map out from under the pad (and the combat panel below it) where there's room.
    this.view.setBottomInset(show ? window.innerHeight - this.root.getBoundingClientRect().top : 0, "camera-pad");
    if (!show) {
      this.held = null;
      return;
    }
    if (this.held) {
      const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
      const [dx, dy] = VECTORS[this.held];
      this.view.pan(dx * PAN_TILES_PER_SEC * dt, dy * PAN_TILES_PER_SEC * dt);
    }
    this.lastFrame = now;
    const room = this.view.panRoom();
    for (const dir of Object.keys(this.arrows) as Dir[]) this.arrows[dir].disabled = !room[dir];
    this.centre.classList.toggle("active", !this.view.following);
  }
}
