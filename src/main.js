import * as THREE from 'three';
import sceneConfig from './data/sceneConfig.json';
import {
  CinemaCamera,
  createCinemaRenderer,
  setupCinemaLighting,
} from './core/cinemaCamera.js';
import { PlayerController } from './core/player.js';
import { InteractionController } from './core/interaction.js';
import { HaramAudio } from './audio/haramAudio.js';
import { HaramHUD } from './ui/hud.js';
import { loadHaramWorld } from './world/haramLoader.js';
import { congregation } from './world/people.js';

const canvas = document.getElementById('viewport');
const entryScreen = document.getElementById('entry-screen');
const startBtn = document.getElementById('start-btn');
const controlsHud = document.getElementById('controls-hud');
const statusPill = document.getElementById('status-pill');
const sitBtn = document.getElementById('sit-btn');
const touchButtons = Array.from(document.querySelectorAll('#touch-controls [data-move]'));

const scene = new THREE.Scene();
const renderer = createCinemaRenderer(canvas);
const lighting = setupCinemaLighting(scene, renderer, 'dhuhr');

const cinemaCamera = new CinemaCamera(sceneConfig.spawn);
const player = new PlayerController({
  canvas,
  cinemaCamera,
  config: sceneConfig,
  sitButton: sitBtn,
  touchButtons,
});

let audio = null;
let interaction = null;

const hud = new HaramHUD({
  initialTime: 'dhuhr',
  onTimeChange: (timeId) => lighting.setTimeOfDay(timeId),
  onInteract: () => interaction?.trigger(),
  onPrayerToggle: () => {
    if (congregation.prayer.active) { congregation.stopPrayer(); hud.showToast('توقفت الصلاة'); }
    else { congregation.startPrayer(); hud.showToast('الصلاة جارية — تابع الصفوف'); }
  },
  onAdhanToggle: async () => {
    const res = await audio?.toggleAdhan();
    if (res && !res.available) hud.showToast('ملف الأذان غير متوفر حالياً');
  },
});

audio = new HaramAudio({
  scene,
  camera: cinemaCamera.camera,
  config: sceneConfig,
  onAdhanChange: (playing) => hud.setAdhanPlaying(playing),
});

interaction = new InteractionController({
  camera: cinemaCamera.camera,
  player,
  hud,
});

let world = null;
const clock = new THREE.Clock();

function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  cinemaCamera.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

startBtn.addEventListener('click', () => {
  entryScreen.classList.add('is-hidden');
  entryScreen.setAttribute('aria-hidden', 'true');
  controlsHud.classList.add('is-active');
  controlsHud.setAttribute('aria-hidden', 'false');
  player.activate();
  audio.start();
});

hud.setProgress(18);
loadHaramWorld(scene, sceneConfig)
  .then((loaded) => {
    hud.setProgress(100);
    world = loaded;
    player.setColliders(loaded.colliders);
    interaction.setInteractables(loaded.interactables);
    if (statusPill) {
      statusPill.textContent = loaded.usedFallback
        ? (sceneConfig.scene?.hallModel ? 'وضع المعاينة المعمارية (في انتظار ملفات GLB)' : 'تم بناء المشهد المعماري')
        : 'تم تحميل مجسم المسجد النبوي';
    }
  })
  .catch((err) => {
    console.error('[haram] world load failed', err);
    if (statusPill) statusPill.textContent = 'المشهد جاهز';
  });

let lastPhase = 'idle';
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (congregation.phase !== lastPhase) {
    lastPhase = congregation.phase;
    hud.setPrayer(congregation.prayer.active, congregation.phaseLabel);
  }
  player.update(dt);
  lighting.update(dt);
  interaction.update(dt);
  audio.update(player.position);
  if (world) world.update(dt);
  renderer.render(scene, cinemaCamera.camera);
}

if (new URLSearchParams(window.location.search).has('debug')) {
  window.__haram3d = {
    scene, camera: cinemaCamera.camera, player, congregation, hud, lighting,
    get world() { return world; },
    fly(x, y, z, yaw, pitch = 0) {
      player.position.set(x, y, z);
      player.yaw = yaw; player.pitch = pitch;
      cinemaCamera.standHeight = y; cinemaCamera.currentHeight = y;
      cinemaCamera.setLookTarget(yaw, pitch);
      cinemaCamera.update(0.016, { position: player.position, speedRatio: 0, isSitting: false });
    },
    look(x, z, yaw, pitch = 0) {
      player.position.set(x, 1.66, z);
      player.yaw = yaw; player.pitch = pitch;
      cinemaCamera.setLookTarget(yaw, pitch);
      cinemaCamera.update(0.016, { position: player.position, speedRatio: 0, isSitting: false });
    },
    setTime(id) { lighting.setTimeOfDay(id); hud.setTimeActive(id); },
    pray(on = true) { if (on) congregation.startPrayer(); else congregation.stopPrayer(); },
    poseNow(name) { congregation.rows.forEach((p) => p.setState('pray', { pose: name, dur: 0.01 })); congregation.imam?.setState('pray', { pose: name, dur: 0.01 }); },
  };
}

animate();
