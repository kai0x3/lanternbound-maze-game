// input.js — keyboard and mouse, translated into game intentions.

const KEY_DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export class Input {
  constructor(canvas, onAction, onPointer) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false, inside: false };
    this.onAction = onAction;
    this.onPointer = onPointer;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (!event.repeat) {
        const action = this.actionFor(event.code);
        if (action) this.onAction(action);
      }
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (event) => {
      this.pointer = { ...this.toCanvas(event), down: this.pointer.down, inside: true };
      this.onPointer('move', this.pointer);
    });
    canvas.addEventListener('pointerdown', (event) => {
      canvas.focus();
      this.pointer = { ...this.toCanvas(event), down: true, inside: true };
      this.onPointer('down', this.pointer);
    });
    window.addEventListener('pointerup', (event) => {
      this.pointer = { ...this.toCanvas(event), down: false, inside: this.pointer.inside };
      this.onPointer('up', this.pointer);
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
      this.onPointer('leave', this.pointer);
    });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  actionFor(code) {
    return {
      Space: 'flare',
      KeyC: 'chalk',
      KeyM: 'map',
      KeyP: 'pause',
      Escape: 'pause',
      KeyR: 'restart',
      Enter: 'confirm',
      KeyH: 'help',
      KeyN: 'sound',
      Digit1: 'difficulty-story',
      Digit2: 'difficulty-standard',
      Digit3: 'difficulty-deluge',
    }[code] || null;
  }

  direction() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const dir = KEY_DIRECTIONS[code];
      if (dir) {
        x += dir.x;
        y += dir.y;
      }
    }
    const length = Math.hypot(x, y);
    return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }
}
