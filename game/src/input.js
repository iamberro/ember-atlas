// Ember Atlas — keyboard and mouse input, one small object.
// Keys are kept as a live Set of lower-cased codes; the game loop reads it
// every step. Clicks set a navigation waypoint (converted to world space by
// main.js, which owns the camera).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.scanHeld = false;
    this.dockPressed = false;
    this.click = null; // {x, y} in screen pixels, consumed by main.js
    this.onKey = null; // (code) => void, for one-shot keys (pause, restart…)
    this.onScanKey = null;

    window.addEventListener('keydown', (e) => {
      const code = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(code)) e.preventDefault();
      if (code === ' ') this.scanHeld = true;
      if (!e.repeat) {
        this.keys.add(code);
        if (code === 'e') this.dockPressed = true;
        if (this.onKey) this.onKey(code);
      }
    });
    window.addEventListener('keyup', (e) => {
      const code = e.key.toLowerCase();
      this.keys.delete(code);
      if (code === ' ') this.scanHeld = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.scanHeld = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.click = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Snapshot the per-frame actions for world.step, then clear the edge ones. */
  actions() {
    const out = {
      thrust: true,
      scan: this.scanHeld,
      dock: this.dockPressed,
    };
    this.dockPressed = false;
    return out;
  }
}
