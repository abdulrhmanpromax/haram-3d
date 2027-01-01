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

loadHaramWorld(scene, sceneConfig)
  .then((loaded) => {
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

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  player.update(dt);
  lighting.update(dt);
  interaction.update(dt);
  audio.update(player.position);
  if (world) world.update(dt);
  renderer.render(scene, cinemaCamera.camera);
}

if (new URLSearchParams(window.location.search).has('debug')) {
  window.__haram3d = { scene, get world() { return world; }, camera: cinemaCamera.camera, player };
}

animate();
