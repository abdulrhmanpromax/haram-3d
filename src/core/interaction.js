import * as THREE from 'three';

const ACTION_TYPES = {
  quran: { type: 'quran', label: 'تصفح المصحف', range: 3.8 },
  tahfeez: { type: 'tahfeez', label: 'اجلس في الحلقة', range: 4.8 },
  zamzam: { type: 'zamzam', label: 'اشرب ماء زمزم', range: 3.6 },
};

const LEGACY_ID_TO_TYPE = {
  quran_shelf: 'quran',
  tahfeez_teacher: 'tahfeez',
  zamzam_cooler: 'zamzam',
};

const CENTER = new THREE.Vector2(0, 0);

function shortestAngleDiff(from, to) {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class InteractionController {
  constructor({ camera, player, hud }) {
    this.camera = camera;
    this.player = player;
    this.hud = hud;
    this.interactables = [];
    this.raycaster = new THREE.Raycaster();
    this.current = null;
    this.glide = null;
    this.tmpDir = new THREE.Vector3();
    this.tmpTo = new THREE.Vector3();

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyE' && !e.repeat && this.player.isActive && !this.hud.isQuranOpen()) {
        this.trigger();
      }
    });
  }

  setInteractables(list) {
    this.interactables = Array.isArray(list) ? list : [];
  }

  trigger() {
    if (!this.current) return;
    const { type, holder } = this.current;

    if (type === 'quran') {
      document.exitPointerLock?.();
      this.player.isActive = false;
      this.#setCurrent(null);
      this.hud.openQuran(() => {
        this.player.isActive = true;
      });
      return;
    }

    if (type === 'tahfeez') {
      this.#sitAtCircle(holder);
      return;
    }

    if (type === 'zamzam') {
      this.hud.showZamzamEffect();
    }
  }

  #getSpec(holder) {
    const key = holder?.userData?.actionType || LEGACY_ID_TO_TYPE[holder?.userData?.id];
    return key ? ACTION_TYPES[key] || null : null;
  }

  #sitAtCircle(holder) {
    const look = holder.userData?.lookTarget;
    const seat = holder.userData?.seatPosition;
    const tx = look ? look[0] : holder.position.x;
    const tz = look ? look[2] : holder.position.z;
    const seatX = seat ? seat[0] : tx - 0.35;
    const seatZ = seat ? seat[2] : tz + 1.55;
    const targetYaw = Math.atan2(seatX - tx, seatZ - tz);

    if (!this.player.isSitting) this.player.toggleSit();
    this.player.velocity.set(0, 0, 0);
    this.glide = { x: seatX, z: seatZ, yaw: targetYaw, pitch: -0.02, elapsed: 0 };
    this.hud.showToast('جلست بهدوء في حلقة التحفيظ — اضغط (قيام) أو C للمغادرة');
  }

  #resolveHolder(obj) {
    let cur = obj;
    while (cur) {
      if (this.#getSpec(cur)) return cur;
      cur = cur.parent;
    }
    return null;
  }

  #findTarget() {
    if (!this.interactables.length) return null;
    this.raycaster.setFromCamera(CENTER, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    for (let i = 0; i < hits.length; i++) {
      const holder = this.#resolveHolder(hits[i].object);
      if (!holder) continue;
      const spec = this.#getSpec(holder);
      const hitDist = Math.hypot(
        this.player.position.x - hits[i].point.x,
        this.player.position.z - hits[i].point.z
      );
      if (hitDist <= spec.range) return { id: holder.userData.id, holder, ...spec };
    }

    this.camera.getWorldDirection(this.tmpDir);
    let best = null;
    let bestDot = 0.94;
    for (let i = 0; i < this.interactables.length; i++) {
      const holder = this.interactables[i];
      const spec = this.#getSpec(holder);
      if (!spec) continue;
      const dist = Math.hypot(
        this.player.position.x - holder.position.x,
        this.player.position.z - holder.position.z
      );
      if (dist > spec.range) continue;
      this.tmpTo.set(holder.position.x, holder.position.y + 0.55, holder.position.z)
        .sub(this.camera.position).normalize();
      const dot = this.tmpDir.dot(this.tmpTo);
      if (dot > bestDot) {
        bestDot = dot;
        best = { id: holder.userData.id, holder, ...spec };
      }
    }
    return best;
  }

  #setCurrent(next) {
    if (this.current?.id === next?.id && this.current?.holder === next?.holder) return;
    this.current = next;
    this.hud.setPrompt(next);
  }

  #updateGlide(dt) {
    if (!this.glide) return;
    if (!this.player.isSitting) {
      this.glide = null;
      return;
    }
    this.glide.elapsed += dt;
    const alpha = 1 - Math.exp(-5.5 * Math.min(dt, 0.05));
    this.player.position.x += (this.glide.x - this.player.position.x) * alpha;
    this.player.position.z += (this.glide.z - this.player.position.z) * alpha;
    this.player.yaw += shortestAngleDiff(this.player.yaw, this.glide.yaw) * alpha;
    this.player.pitch += (this.glide.pitch - this.player.pitch) * alpha;
    this.player.velocity.set(0, 0, 0);
    this.player.cinemaCamera.setLookTarget(this.player.yaw, this.player.pitch);

    const posDone = Math.hypot(this.glide.x - this.player.position.x, this.glide.z - this.player.position.z) < 0.03;
    const yawDone = Math.abs(shortestAngleDiff(this.player.yaw, this.glide.yaw)) < 0.02;
    if ((posDone && yawDone) || this.glide.elapsed > 1.6) this.glide = null;
  }

  update(dt) {
    this.#updateGlide(dt);
    if (!this.player.isActive || this.hud.isQuranOpen()) {
      this.#setCurrent(null);
      return;
    }
    this.#setCurrent(this.#findTarget());
  }
}
