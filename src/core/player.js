import * as THREE from 'three';

const MOVE_KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'backward', ArrowDown: 'backward',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export class PlayerController {
  constructor({ canvas, cinemaCamera, config, sitButton, touchButtons }) {
    this.canvas = canvas;
    this.cinemaCamera = cinemaCamera;
    this.sitButton = sitButton;
    this.bounds = config.scene?.bounds || { minX: -15, maxX: 15, minZ: -23, maxZ: 21 };

    const [sx = 0, sy = 1.65, sz = 16] = config.spawn?.position || [];
    this.position = new THREE.Vector3(sx, sy, sz);
    this.yaw = config.spawn?.yaw ?? 0;
    this.pitch = config.spawn?.pitch ?? 0;

    this.radius = 0.44;
    this.walkSpeed = 3.1;
    this.briskSpeed = 4.4;
    this.isActive = false;
    this.isSitting = false;
    this.isBrisk = false;
    this.colliders = [];
    this.input = { forward: false, backward: false, left: false, right: false };
    this.velocity = new THREE.Vector3();
    this.dragId = null;
    this.lastX = 0;
    this.lastY = 0;

    this.#bindEvents(touchButtons);
    this.#syncSitUI();
  }

  setColliders(list) {
    this.colliders = Array.isArray(list) ? list : [];
  }

  activate() {
    this.isActive = true;
    // Pointer lock is opt-in (F) so the HUD stays clickable; drag-to-look is the default.
  }

  #togglePointerLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    else this.#requestPointerLockSafe();
  }

  toggleSit() {
    this.isSitting = !this.isSitting;
    this.#syncSitUI();
  }

  #syncSitUI() {
    if (!this.sitButton) return;
    this.sitButton.textContent = this.isSitting ? 'قيام' : 'جلوس';
    this.sitButton.setAttribute('aria-pressed', String(this.isSitting));
  }

  #requestPointerLockSafe() {
    if (window.matchMedia?.('(pointer: coarse)').matches || !this.canvas?.requestPointerLock) return;
    try {
      this.canvas.requestPointerLock()?.catch?.(() => {});
    } catch {
      // Drag-to-look remains active as fallback.
    }
  }

  #look(dx, dy, sens) {
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.25, 1.25);
    this.cinemaCamera.setLookTarget(this.yaw, this.pitch);
  }

  #bindEvents(touchButtons = []) {
    const onKey = (e, down) => {
      if (down && e.code === 'KeyC' && !e.repeat && this.isActive) return this.toggleSit();
      if (down && e.code === 'KeyF' && !e.repeat && this.isActive) return this.#togglePointerLock();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.isBrisk = down;
      const dir = MOVE_KEYS[e.code];
      if (dir && (!down || this.isActive)) this.input[dir] = down;
    };
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    window.addEventListener('blur', () => {
      Object.keys(this.input).forEach((k) => { this.input[k] = false; });
      this.isBrisk = false;
      this.dragId = null;
    });

    document.addEventListener('mousemove', (e) => {
      if (this.isActive && document.pointerLockElement === this.canvas) {
        this.#look(e.movementX, e.movementY, 0.0022);
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.isActive) return;
      if (this.dragId === null) {
        this.dragId = e.pointerId;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isActive || e.pointerId !== this.dragId || document.pointerLockElement === this.canvas) return;
      const sens = e.pointerType === 'touch' ? 0.0052 : 0.0036;
      this.#look(e.clientX - this.lastX, e.clientY - this.lastY, sens);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    const endDrag = (e) => { if (e.pointerId === this.dragId) this.dragId = null; };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    this.sitButton?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleSit(); });

    touchButtons.forEach((btn) => {
      const dir = btn.dataset.move;
      if (!dir) return;
      const setMove = (pressed) => (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.input[dir] = pressed;
        btn.classList.toggle('is-pressed', pressed);
      };
      btn.addEventListener('pointerdown', setMove(true));
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => btn.addEventListener(ev, setMove(false)));
    });
  }

  #collidesAt(x, z) {
    const r = this.radius;
    const b = this.bounds;
    if (x - r < b.minX || x + r > b.maxX || z - r < b.minZ || z + r > b.maxZ) return true;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  update(dt) {
    const safeDt = Math.min(dt, 0.05);
    const fwd = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
    const str = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);

    let dx = 0;
    let dz = 0;
    if (this.isActive && !this.isSitting && (fwd !== 0 || str !== 0)) {
      const inv = 1 / Math.hypot(fwd, str);
      const nf = fwd * inv;
      const ns = str * inv;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const speed = this.isBrisk ? this.briskSpeed : this.walkSpeed;
      dx = (-sinY * nf + cosY * ns) * speed;
      dz = (-cosY * nf - sinY * ns) * speed;
    }

    const accel = 1 - Math.exp(-10 * safeDt);
    this.velocity.x += (dx - this.velocity.x) * accel;
    this.velocity.z += (dz - this.velocity.z) * accel;

    const nx = this.position.x + this.velocity.x * safeDt;
    if (!this.#collidesAt(nx, this.position.z)) this.position.x = nx;
    else this.velocity.x = 0;

    const nz = this.position.z + this.velocity.z * safeDt;
    if (!this.#collidesAt(this.position.x, nz)) this.position.z = nz;
    else this.velocity.z = 0;

    const speedRatio = Math.hypot(this.velocity.x, this.velocity.z) / this.walkSpeed;
    this.cinemaCamera.update(safeDt, { position: this.position, speedRatio, isSitting: this.isSitting });
  }
}
