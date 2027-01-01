import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createCinemaRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const origRender = renderer.render.bind(renderer);
  const origSetSize = renderer.setSize.bind(renderer);
  let composer = null, renderPass = null, bloomPass = null, inCompose = false;

  const initComposer = (scene, camera) => {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    composer.setSize(w, h);
    renderPass = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, w >> 1), Math.max(1, h >> 1)), 0.28, 0.4, 0.9);
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  };

  renderer.setSize = (w, h, updateStyle) => {
    origSetSize(w, h, updateStyle);
    if (composer) {
      composer.setSize(w, h);
      bloomPass?.resolution.set(Math.max(1, w >> 1), Math.max(1, h >> 1));
    }
  };
  renderer.render = (scene, camera) => {
    if (inCompose || renderer.getRenderTarget() !== null || !camera?.isPerspectiveCamera || !scene?.isScene) {
      return origRender(scene, camera);
    }
    if (!composer) initComposer(scene, camera);
    else { renderPass.scene = scene; renderPass.camera = camera; }
    inCompose = true;
    try { composer.render(); } finally { inCompose = false; }
  };
  return renderer;
}

const TIME_PRESETS = {
  fajr: { sky: '#243756', fogCol: '#354866', fog: 0.0145, env: 0.26, exp: 0.96, hSky: '#6d8cb8', hGnd: '#2b221a', hInt: 0.36, sCol: '#f2a86b', sInt: 1.08, sPos: [26, 8.5, 14], wCol: '#ffd082', wInt: 22, glow: 1.65 },
  dhuhr: { sky: '#ebe1cf', fogCol: '#ece2d0', fog: 0.0085, env: 0.36, exp: 1.02, hSky: '#ffefd4', hGnd: '#6b533b', hInt: 0.46, sCol: '#fff0cf', sInt: 3.15, sPos: [10, 17, 24], wCol: '#ffdfa8', wInt: 13.5, glow: 0.85 },
  maghrib: { sky: '#c6744c', fogCol: '#d68960', fog: 0.0135, env: 0.30, exp: 0.98, hSky: '#f0a66c', hGnd: '#3f2a1d', hInt: 0.42, sCol: '#ff853d', sInt: 2.25, sPos: [-24, 8, 16], wCol: '#ffc970', wInt: 24, glow: 1.85 },
  night: { sky: '#0b1426', fogCol: '#121d34', fog: 0.016, env: 0.16, exp: 0.94, hSky: '#233554', hGnd: '#16120e', hInt: 0.24, sCol: '#88ace0', sInt: 0.42, sPos: [-12, 22, 18], wCol: '#ffc062', wInt: 30, glow: 2.25 },
};

const WARM_POOLS = [
  [0, 4.15, -3.25, 1.0, 15, 1.65],
  [0, 4.15, -9.75, 1.0, 16, 1.65],
  [0, 4.15, -16.25, 0.95, 16, 1.65],
  [-7.85, 4.3, -9.75, 0.78, 15, 1.65],
  [7.85, 4.3, -9.75, 0.78, 15, 1.65],
  [0, 5.8, 8.5, 0.55, 18, 1.7],
];

async function loadOptionalHdrEnv(scene, renderer, fallbackRT) {
  try {
    const res = await fetch('./textures/env.hdr');
    if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) return;
    const buf = await res.arrayBuffer();
    const head = buf.byteLength >= 10 ? new Uint8Array(buf, 0, 2) : null;
    if (!head || head[0] !== 0x23 || head[1] !== 0x3f) return;
    const blobUrl = URL.createObjectURL(new Blob([buf]));
    new RGBELoader().load(blobUrl, (hdr) => {
      URL.revokeObjectURL(blobUrl);
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose(); pmrem.dispose(); fallbackRT?.dispose();
    }, undefined, () => URL.revokeObjectURL(blobUrl));
  } catch { /* Smooth fallback to RoomEnvironment */ }
}

export function setupCinemaLighting(scene, renderer, initialTime = 'dhuhr', options = {}) {
  scene.background = new THREE.Color('#ebe1cf');
  scene.fog = new THREE.FogExp2('#ece2d0', 0.0085);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const fallbackRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = fallbackRT.texture;
  scene.environmentIntensity = 0.36;
  pmrem.dispose();
  loadOptionalHdrEnv(scene, renderer, fallbackRT);

  const hemi = new THREE.HemisphereLight('#ffefd4', '#6b533b', 0.46);
  hemi.position.set(0, 24, 0);
  const sun = new THREE.DirectionalLight('#fff0cf', 3.15);
  sun.position.set(10, 17, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 1.5, far: 72, left: -24, right: 24, top: 24, bottom: -24 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.2;

  const warmLights = WARM_POOLS.map(([x, y, z, weight, dist, decay]) => {
    const l = new THREE.PointLight('#ffdfa8', 13.5 * weight, dist, decay);
    l.position.set(x, y, z); l.userData.weight = weight; return l;
  });
  scene.add(hemi, sun, ...warmLights);

  const listeners = new Set(options.onGlowChange ? [options.onGlowChange] : []);
  let chandelierMat = options.chandelierMaterial || null, currentGlow = TIME_PRESETS.dhuhr.glow, currentTime = initialTime;
  const t = { sky: new THREE.Color(), fogCol: new THREE.Color(), hSky: new THREE.Color(), hGnd: new THREE.Color(), sCol: new THREE.Color(), wCol: new THREE.Color(), sPos: new THREE.Vector3(), p: TIME_PRESETS.dhuhr };

  const emitGlow = () => {
    if (chandelierMat) chandelierMat.emissiveIntensity = currentGlow;
    const state = { glow: currentGlow, hallIntensity: warmLights[0].intensity, timeOfDay: currentTime, warmColor: warmLights[0].color };
    listeners.forEach((fn) => fn(state));
  };
  const apply = (a) => {
    const p = t.p;
    scene.background.lerp(t.sky, a); scene.fog.color.lerp(t.fogCol, a);
    scene.fog.density += (p.fog - scene.fog.density) * a;
    scene.environmentIntensity += (p.env - scene.environmentIntensity) * a;
    renderer.toneMappingExposure += (p.exp - renderer.toneMappingExposure) * a;
    hemi.color.lerp(t.hSky, a); hemi.groundColor.lerp(t.hGnd, a); hemi.intensity += (p.hInt - hemi.intensity) * a;
    sun.color.lerp(t.sCol, a); sun.intensity += (p.sInt - sun.intensity) * a; sun.position.lerp(t.sPos, a);
    const lead = warmLights[0];
    lead.color.lerp(t.wCol, a); lead.intensity += (p.wInt - lead.intensity) * a;
    for (let i = 1; i < warmLights.length; i++) { warmLights[i].color.copy(lead.color); warmLights[i].intensity = lead.intensity * warmLights[i].userData.weight; }
    currentGlow += (p.glow - currentGlow) * a;
    emitGlow();
  };
  const setTimeOfDay = (name, immediate = false) => {
    const p = TIME_PRESETS[name] || TIME_PRESETS.dhuhr; currentTime = TIME_PRESETS[name] ? name : 'dhuhr'; t.p = p;
    t.sky.set(p.sky); t.fogCol.set(p.fogCol); t.hSky.set(p.hSky); t.hGnd.set(p.hGnd); t.sCol.set(p.sCol); t.wCol.set(p.wCol); t.sPos.set(...p.sPos);
    if (immediate) apply(1);
  };
  setTimeOfDay(initialTime, true);
  return {
    setTimeOfDay,
    onGlowChange: (fn) => { if (typeof fn === 'function') { listeners.add(fn); emitGlow(); } },
    bindChandelierMaterial: (mat) => { chandelierMat = mat; emitGlow(); },
    update: (dt) => apply(1 - Math.exp(-3.2 * Math.min(dt, 0.05))),
  };
}

export class CinemaCamera {
  constructor(spawn = {}) {
    const [x = 0, y = 1.65, z = 16] = spawn.position || [];
    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
    this.camera.rotation.order = 'YXZ';
    this.standHeight = this.currentHeight = y; this.sitHeight = 0.78;
    this.targetYaw = this.currentYaw = spawn.yaw ?? 0; this.targetPitch = this.currentPitch = spawn.pitch ?? 0;
    this.bobTime = this.bobStrength = this.idleTime = 0; this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.camera.position.set(x, y, z);
  }
  setLookTarget(yaw, pitch) { this.targetYaw = yaw; this.targetPitch = THREE.MathUtils.clamp(pitch, -1.28, 1.28); }
  resize(w, h) { this.camera.aspect = w / Math.max(h, 1); this.camera.updateProjectionMatrix(); }
  update(dt, { position, speedRatio = 0, isSitting = false }) {
    const safeDt = Math.min(dt, 0.05), lookA = 1 - Math.exp(-11.5 * safeDt), heightA = 1 - Math.exp(-6.5 * safeDt);
    this.currentYaw += (this.targetYaw - this.currentYaw) * lookA;
    this.currentPitch += (this.targetPitch - this.currentPitch) * lookA;
    this.currentHeight += ((isSitting ? this.sitHeight : this.standHeight) - this.currentHeight) * heightA;
    const walk = isSitting ? 0 : Math.min(speedRatio, 1.25);
    this.bobStrength += (walk - this.bobStrength) * (1 - Math.exp(-8 * safeDt)); this.idleTime += safeDt;
    if (this.bobStrength > 0.01) this.bobTime += safeDt * (6.8 + walk * 2.2);
    const bobY = Math.sin(this.bobTime * 2) * 0.036 * this.bobStrength, bobX = Math.cos(this.bobTime) * 0.022 * this.bobStrength;
    const bobRoll = Math.cos(this.bobTime) * 0.0065 * this.bobStrength, breathY = Math.sin(this.idleTime * 1.5) * 0.005 * (1 - this.bobStrength);
    const cY = Math.cos(this.currentYaw), sY = Math.sin(this.currentYaw);
    this.camera.position.set(position.x + cY * bobX, this.currentHeight + bobY + breathY, position.z - sY * bobX);
    this.euler.set(this.currentPitch, this.currentYaw, bobRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(this.euler);
  }
}
