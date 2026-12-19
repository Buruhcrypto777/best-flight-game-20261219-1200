// Keyboard, mouse-steer and touch controls, normalised into one stick/throttle reading.

export class InputControls {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseSteer = false;
    this.mouseX = 0.5; this.mouseY = 0.5;
    this.touch = null;
    this.pressed = new Set();   // edge-triggered, cleared each frame by the game
    canvas.addEventListener('keydown', () => {});
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) / r.width;
      this.mouseY = (e.clientY - r.top) / r.height;
    });
    canvas.addEventListener('mousedown', () => { this.mouseSteer = true; this.pressed.add('mouse'); });
    window.addEventListener('mouseup', () => { this.mouseSteer = false; });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      this.touch = { id: t.identifier, startX: t.clientX, startY: t.clientY, x: t.clientX, y: t.clientY };
      this.pressed.add('mouse');
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      if (!this.touch) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.id) { this.touch.x = t.clientX; this.touch.y = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    const endTouch = (e) => {
      for (const t of e.changedTouches) if (this.touch && t.identifier === this.touch.id) this.touch = null;
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }
  wasPressed(...names) { return names.some((n) => this.pressed.has(n)); }
  endFrame() { this.pressed.clear(); }

  // The pilot's hands, this frame.
  read() {
    let bank = 0, pitch = 0, throttleDelta = 0;
    if (this.down('a', 'arrowleft')) bank -= 1;
    if (this.down('d', 'arrowright')) bank += 1;
    if (this.down('arrowdown', 's')) pitch += 1;    // pull back, nose up — like a real stick
    if (this.down('arrowup')) pitch -= 1;
    if (this.down('w', 'shift')) throttleDelta += 1;
    if (this.down('control', 'ctrl')) throttleDelta -= 1;
    if (this.down('x')) throttleDelta -= 1;
    if (this.mouseSteer) {
      bank += clamp((this.mouseX - 0.5) * 2.6, -1, 1);
      pitch += clamp((this.mouseY - 0.52) * 2.4, -1, 1);
    }
    if (this.touch) {
      bank += clamp((this.touch.x - this.touch.startX) / 90, -1, 1);
      pitch += clamp((this.touch.y - this.touch.startY) / 90, -1, 1);
      throttleDelta += 0.6; // touch pilots fly at cruise unless they brake with a second finger tap
    }
    return {
      bankInput: clamp(bank, -1, 1),
      pitchInput: clamp(pitch, -1, 1),
      throttleDelta: clamp(throttleDelta, -1, 1),
      brake: this.down(' ', 'b'),
    };
  }
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
