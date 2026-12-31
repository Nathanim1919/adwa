const KEYS = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Space: 'jump',
  KeyE: 'interact',
  Enter: 'interact',
  KeyQ: 'dodge',
  KeyC: 'crouch',
  KeyZ: 'view',
  KeyH: 'call',
  KeyF: 'heavy',
  KeyV: 'kick',
  KeyG: 'throw',
  KeyX: 'aim',
  KeyR: 'fury',
  KeyJ: 'attack',
  KeyK: 'block',
};
const MOUSE = ['attack', 'aim', 'block']; // left, middle, right
/** Unifies keyboard + mouse, gamepad and touch into one set of named actions. */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.lookX = this.lookY = 0;
    this.zoom = 0; // steps of the mouse wheel: more than 0 moves the camera away
    this.stick = { x: 0, y: 0 };
    this.enabled = false;
    this.sens = 1;
    this.touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    this.pad = {};
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a || !this.enabled) return;
      e.preventDefault();
      if (!e.repeat) this.down(a);
    });
    addEventListener('keyup', (e) => this.up(KEYS[e.code]));
    addEventListener('blur', () => this.held.clear());
    // The browser hands over the mouse a moment after it was asked. By then a menu may have opened and need it.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement && !this.wantsMouse) document.exitPointerLock();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.touch) return;
      if (document.pointerLockElement !== canvas) {
        this.capture();
        this.drag = true;
      }
      const b = MOUSE[e.button];
      b && this.down(b);
    });
    addEventListener('mouseup', (e) => {
      this.drag = false;
      this.up(MOUSE[e.button]);
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (this.enabled && !this.touch && (document.pointerLockElement === canvas || this.drag)) {
        this.lookX += Math.max(-90, Math.min(90, e.movementX)) * 0.0023;
        this.lookY += Math.max(-90, Math.min(90, e.movementY)) * 0.0021;
      }
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        this.zoom += Math.max(-1, Math.min(1, e.deltaY / (e.deltaMode ? 3 : 100)));
      },
      { passive: false },
    );
    if (this.touch) this.buildTouch();
  }
  capture() {
    this.wantsMouse = true;
    if (!this.touch)
      try {
        this.canvas.requestPointerLock()?.catch?.(() => {});
      } catch {
        /* drag-look still works */
      }
  }
  release() {
    this.wantsMouse = false;
    this.held.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  down(a) {
    this.held.add(a);
    this.pressed.add(a);
  }
  up(a) {
    if (this.held.delete(a)) this.released.add(a);
  }
  is(a) {
    return this.held.has(a);
  }
  hit(a) {
    return this.pressed.has(a);
  }
  /** Let go by the player this frame, not dropped by a cutscene or a pause. */
  letGo(a) {
    return this.released.has(a);
  }
  buildTouch() {
    document.body.classList.add('touch');
    const ui = document.getElementById('touch'),
      base = ui.querySelector('.stick'),
      nub = base.firstElementChild;
    let sid = null,
      ox = 0,
      oy = 0;
    const look = new Map();
    for (const b of ui.querySelectorAll('[data-a]')) {
      const a = b.dataset.a;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.setPointerCapture(e.pointerId);
        b.classList.add('on');
        if (a === 'crouch') this.pressed.add(a);
        else this.down(a);
      });
      const up = () => {
        b.classList.remove('on');
        this.up(a);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    }
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.clientX < innerWidth * 0.42 && sid === null) {
        sid = e.pointerId;
        ox = e.clientX;
        oy = e.clientY;
        base.style.cssText = `left:${ox}px;top:${oy}px;bottom:auto`;
        base.classList.add('on');
      } else look.set(e.pointerId, [e.clientX, e.clientY]);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) {
        let x = (e.clientX - ox) / 56,
          y = (e.clientY - oy) / 56;
        const l = Math.hypot(x, y);
        if (l > 1) {
          x /= l;
          y /= l;
        }
        this.stick = { x, y };
        nub.style.transform = `translate(${x * 42}px,${y * 42}px)`;
      } else if (look.has(e.pointerId)) {
        const p = look.get(e.pointerId);
        if (look.size === 2) {
          // two fingers: closer together moves the camera away
          const [other] = [...look].filter(([id]) => id !== e.pointerId).map(([, place]) => place);
          const before = Math.hypot(p[0] - other[0], p[1] - other[1]);
          const after = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
          this.zoom += (before - after) / 45;
          look.set(e.pointerId, [e.clientX, e.clientY]);
          return;
        }
        this.lookX += (e.clientX - p[0]) * 0.0062;
        this.lookY += (e.clientY - p[1]) * 0.0052;
        look.set(e.pointerId, [e.clientX, e.clientY]);
      }
    });
    const end = (e) => {
      if (e.pointerId === sid) {
        sid = null;
        this.stick = { x: 0, y: 0 };
        nub.style.transform = '';
        base.classList.remove('on');
        base.style.cssText = '';
      }
      look.delete(e.pointerId);
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }
  poll(dt) {
    const g = navigator.getGamepads?.().find?.((p) => p?.connected && p.mapping === 'standard');
    this.padMove = null;
    if (!g || !this.enabled) return;
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v);
    this.padMove = { x: dz(g.axes[0]), y: dz(g.axes[1]) };
    this.lookX += dz(g.axes[2]) * dt * 2.9;
    this.lookY += dz(g.axes[3]) * dt * 2.2;
    [
      ['jump', 0],
      ['dodge', 1],
      ['attack', 2],
      ['heavy', 3],
      ['fury', 4],
      ['block', 6],
      ['kick', 5],
      ['throw', 13],
      ['run', 7],
      ['interact', 12],
      ['crouch', 10],
      ['aim', 11],
      ['view', 8],
    ].forEach(([a, i]) => {
      const d = g.buttons[i]?.pressed;
      if (d && !this.pad[a]) this.down(a);
      if (!d && this.pad[a]) this.up(a);
      this.pad[a] = d;
    });
  }
  get move() {
    let x = this.stick.x + (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0),
      y = this.stick.y + (this.is('down') ? 1 : 0) - (this.is('up') ? 1 : 0);
    if (this.padMove) {
      x += this.padMove.x;
      y += this.padMove.y;
    }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l, l: 1 } : { x, y, l };
  }
  get running() {
    return this.is('run') || (this.touch && Math.hypot(this.stick.x, this.stick.y) > 0.97);
  }
  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.lookX = this.lookY = this.zoom = 0;
  }
}
