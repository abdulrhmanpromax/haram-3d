import * as THREE from 'three';

async function loadBufferSafe(ctx, url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) return null;
    const data = await res.arrayBuffer();
    return data.byteLength < 64 ? null : await ctx.decodeAudioData(data);
  } catch {
    return null;
  }
}

export class HaramAudio {
  constructor({ scene, camera, config, onAdhanChange }) {
    this.scene = scene;
    this.cfg = config.audio || {};
    this.gateZ = this.cfg.gateZ ?? config.gate?.position?.[2] ?? 6;
    this.onAdhanChange = onAdhanChange;

    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.ctx = this.listener.context;

    this.reverbReady = false;
    this.convolver = this.ctx.createConvolver();
    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0;
    this.wetGain.connect(this.listener.getInput());

    this.adhanSound = null;
    this.adhanSend = null;
    this.ambienceSound = null;
    this.ambienceSend = null;
    this.spots = [];
    this.loadedPromise = null;
    this.isInside = false;
  }

  async start() {
    await this.#resumeCtx();
    await this.#ensureLoaded();
    if (this.ambienceSound && !this.ambienceSound.isPlaying) this.ambienceSound.play();
    this.spots.forEach(({ sound }) => { if (!sound.isPlaying) sound.play(); });
    this.#applyAcousticMix(this.isInside, true);
  }

  async toggleAdhan() {
    await this.#resumeCtx();
    await this.#ensureLoaded();
    if (!this.adhanSound) {
      this.#setAdhanState(false);
      return { playing: false, available: false };
    }
    if (this.adhanSound.isPlaying) {
      this.adhanSound.stop();
      this.#setAdhanState(false);
      return { playing: false, available: true };
    }
    this.adhanSound.play();
    this.#setAdhanState(true);
    return { playing: true, available: true };
  }

  update(pos) {
    if (!pos) return;
    const inside = pos.z < this.gateZ;
    if (inside !== this.isInside) {
      this.isInside = inside;
      this.#applyAcousticMix(inside, false);
    }
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i];
      const dist = Math.hypot(pos.x - s.pos.x, pos.z - s.pos.z);
      const t = THREE.MathUtils.clamp(1 - dist / s.radius, 0, 1);
      s.sound.setVolume(s.baseVolume * t * t * (3 - 2 * t));
    }
  }

  async #resumeCtx() {
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
  }

  #setAdhanState(playing) {
    this.onAdhanChange?.(playing);
  }

  #applyAcousticMix(inside, immediate) {
    const now = this.ctx.currentTime;
    const wet = this.reverbReady ? (inside ? 0.75 : 0.18) : 0;
    const ambBase = this.cfg.ambience?.volume ?? 0.24;
    if (immediate) this.wetGain.gain.setValueAtTime(wet, now);
    else this.wetGain.gain.setTargetAtTime(wet, now, 0.35);
    this.ambienceSend?.gain.setTargetAtTime(inside ? 0.85 : 0.22, now, 0.35);
    this.adhanSend?.gain.setTargetAtTime(inside ? 0.95 : 0.38, now, 0.35);
    this.ambienceSound?.setVolume(inside ? ambBase : ambBase * 0.72);
  }

  #ensureLoaded() {
    if (!this.loadedPromise) this.loadedPromise = this.#loadAll();
    return this.loadedPromise;
  }

  async #loadAll() {
    const [irBuf, adhanBuf, ambBuf] = await Promise.all([
      loadBufferSafe(this.ctx, this.cfg.reverbIr),
      loadBufferSafe(this.ctx, this.cfg.adhan?.url),
      loadBufferSafe(this.ctx, this.cfg.ambience?.url),
    ]);

    if (irBuf) {
      this.convolver.buffer = irBuf;
      this.convolver.connect(this.wetGain);
      this.reverbReady = true;
    }
    if (adhanBuf) this.#setupAdhan(adhanBuf);
    if (ambBuf) this.#setupAmbience(ambBuf);

    const spots = Array.isArray(this.cfg.spots) ? this.cfg.spots : [];
    await Promise.all(spots.map((def) => this.#loadSpot(def)));
    this.#applyAcousticMix(this.isInside, true);
  }

  #setupAdhan(buf) {
    const ac = this.cfg.adhan || {};
    const anchor = new THREE.Object3D();
    anchor.position.set(...(ac.position || [0, 7.1, -10]));
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(buf);
    sound.setRefDistance(ac.refDistance ?? 14);
    sound.setMaxDistance(ac.maxDistance ?? 65);
    sound.setRolloffFactor(0.65);
    sound.setVolume(ac.volume ?? 0.9);
    sound.onEnded = () => {
      sound.isPlaying = false;
      this.#setAdhanState(false);
    };
    this.adhanSend = this.ctx.createGain();
    this.adhanSend.gain.value = 0.55;
    sound.getOutput().connect(this.adhanSend);
    this.adhanSend.connect(this.convolver);
    anchor.add(sound);
    this.scene.add(anchor);
    this.adhanSound = sound;
  }

  #setupAmbience(buf) {
    const sound = new THREE.Audio(this.listener);
    sound.setBuffer(buf);
    sound.setLoop(true);
    sound.setVolume(this.cfg.ambience?.volume ?? 0.24);
    this.ambienceSend = this.ctx.createGain();
    this.ambienceSend.gain.value = 0.3;
    sound.getOutput().connect(this.ambienceSend);
    this.ambienceSend.connect(this.convolver);
    this.ambienceSound = sound;
  }

  async #loadSpot(def) {
    const buf = await loadBufferSafe(this.ctx, def.url);
    if (!buf) return;
    const radius = def.radius ?? 4.5;
    const anchor = new THREE.Object3D();
    anchor.position.set(...(def.position || [0, 1.4, 0]));
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(buf);
    sound.setLoop(true);
    sound.setDistanceModel('linear');
    sound.setRefDistance(0.75);
    sound.setMaxDistance(radius);
    sound.setRolloffFactor(1);
    sound.setVolume(0);
    anchor.add(sound);
    this.scene.add(anchor);
    this.spots.push({ pos: anchor.position, radius, baseVolume: def.volume ?? 0.85, sound });
  }
}
