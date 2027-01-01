import * as THREE from 'three';
import haramDetails from '../data/haramDetails.json';
import { createHaramMaterials } from './materials.js';

const DUMMY = new THREE.Object3D(); DUMMY.rotation.order = 'YXZ';
const TMP_COLOR = new THREE.Color(), HIT_MAT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const BOOK_COLORS = ['#125032', '#6b1b29', '#193257'], STUDENT_COLORS = ['#ece7dc', '#dad3c5', '#ced6d1', '#e2dacb', '#d1d7de', '#e6dfd0'];
const stdMat = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const toWorld = (cx, cz, ry, lx, ly, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [cx + lx * c + lz * s, ly, cz - lx * s + lz * c]; };
const makeInstanced = (geo, mat, items, cast = true, recv = true) => {
  const m = new THREE.InstancedMesh(geo, mat, items.length); m.castShadow = cast; m.receiveShadow = recv;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]; DUMMY.position.set(...it.p); DUMMY.rotation.set(...(it.r || [0, 0, 0])); DUMMY.scale.set(...(it.s || [1, 1, 1]));
    DUMMY.updateMatrix(); m.setMatrixAt(i, DUMMY.matrix); if (it.c) m.setColorAt(i, TMP_COLOR.set(it.c));
  }
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; return m;
};
const addHitbox = (g, size, pos, ry, data, list) => { const b = new THREE.Mesh(new THREE.BoxGeometry(...size), HIT_MAT); b.position.set(...pos); b.rotation.y = ry; b.userData = data; g.add(b); list.push(b); };
const makeCanvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'); draw(ctx, w, h); const tex = new THREE.CanvasTexture(c); if (srgb) tex.colorSpace = THREE.SRGBColorSpace; return { ctx, tex }; };
const makeContactShadowTex = () => makeCanvasTex(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(8,6,4,0.56)'); g.addColorStop(0.46, 'rgba(8,6,4,0.34)'); g.addColorStop(0.78, 'rgba(8,6,4,0.11)'); g.addColorStop(1, 'rgba(8,6,4,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}, false).tex;
const makeCoolerBadgeTex = (cold) => makeCanvasTex(512, 256, (ctx, w, h) => {
  const bg = cold ? '#0a5270' : '#7a3514', fg = cold ? '#073c52' : '#5e270d';
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fbf7ef'; ctx.fillRect(14, 14, w - 28, h - 28);
  ctx.fillStyle = bg; ctx.fillRect(14, 14, w - 28, 92); ctx.strokeStyle = '#d7b35d'; ctx.lineWidth = 5; ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff8e8'; ctx.font = '700 50px "Amiri","Geeza Pro",serif'; ctx.fillText('ماء زمزم', w / 2, 62);
  ctx.fillStyle = fg; ctx.font = '700 56px "Geeza Pro",sans-serif'; ctx.fillText(cold ? 'مبرد' : 'غير مبرد', w / 2, 166);
}).tex;
const makeSignTex = (s) => makeCanvasTex(512, 160, (ctx, w, h) => {
  ctx.fillStyle = '#0b5234'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = '#d7b35d'; ctx.lineWidth = 2; ctx.strokeRect(16, 16, w - 32, h - 32); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.font = '700 62px system-ui,sans-serif'; ctx.fillText(s.arrow || '↑', 66, h / 2 + 2); ctx.font = '700 42px "Amiri","Geeza Pro",serif'; ctx.fillText(s.textAr, 290, 58);
  ctx.fillStyle = '#e7f4ec'; ctx.font = '600 24px system-ui,sans-serif'; ctx.fillText(s.textEn || '', 290, 114);
}).tex;

export function createHumanLifeController() {
  const mixers = [], idles = []; let t = 0;
  return {
    register(holder, asset, animations = [], opts = {}) {
      const phase = holder.position.x * 1.37 + holder.position.z * 0.91 + idles.length * 1.7;
      if (animations?.length) { const m = new THREE.AnimationMixer(asset), a = m.clipAction(animations[0]); a.time = Math.abs(phase) % 2.5; a.play(); mixers.push(m); return; }
      idles.push({ asset, head: asset.userData?.head || asset.getObjectByName('head') || null, bs: asset.scale.clone(), phase, freq: 1.55 + Math.abs(Math.sin(phase)) * 0.45, sitting: opts.posture === 'sitting' });
    },
    update(dt) {
      t += dt; for (let i = 0; i < mixers.length; i++) mixers[i].update(dt);
      for (let i = 0; i < idles.length; i++) {
        const it = idles[i], b = Math.sin(t * it.freq + it.phase), { bs } = it;
        it.asset.scale.set(bs.x * (1 - b * 0.004), bs.y * (1 + b * 0.014), bs.z * (1 - b * 0.004));
        if (it.sitting) { it.asset.rotation.x = Math.sin(t * 1.1 + it.phase) * 0.022; if (it.head) { it.head.rotation.x = Math.sin(t * 1.1 + it.phase) * 0.04; it.head.rotation.y = Math.sin(t * 0.55 + it.phase) * 0.08; } }
        else { it.asset.rotation.z = Math.sin(t * 0.65 + it.phase) * 0.008; if (it.head) it.head.rotation.y = Math.sin(t * 0.5 + it.phase) * 0.1; }
      }
    },
  };
}

function pushCabinet(cx, cz, ry, [w, h, d], ci, L, sh) {
  L.wood.push({ p: toWorld(cx, cz, ry, 0, h / 2, -d / 2 + 0.02), r: [0, ry, 0], s: [w, h, 0.04] });
  [-1, 1].forEach((s) => L.wood.push({ p: toWorld(cx, cz, ry, s * (w / 2 - 0.024), h / 2, 0), r: [0, ry, 0], s: [0.048, h, d] }));
  [0.08, 0.44, 0.78, 1.12, h - 0.02].forEach((ly) => L.wood.push({ p: toWorld(cx, cz, ry, 0, ly, 0), r: [0, ry, 0], s: [w - 0.04, 0.038, d] }));
  L.trims.push({ p: toWorld(cx, cz, ry, 0, h + 0.025, 0), r: [0, ry, 0], s: [w + 0.06, 0.055, d + 0.06] }, { p: toWorld(cx, cz, ry, 0, 0.03, d / 2 - 0.01), r: [0, ry, 0], s: [w + 0.02, 0.06, 0.03] });
  [0.44, 0.78, 1.12].forEach((sy, si) => { for (let b = 0; b < 11; b++) {
    const lx = -w * 0.41 + b * ((w * 0.82) / 10), bh = 0.21 + ((b + si + ci) % 3) * 0.018;
    L.books.push({ p: toWorld(cx, cz, ry, lx, sy + 0.02 + bh / 2, 0.045), r: [0, ry, ((b % 4) - 1.5) * 0.02], s: [0.062, bh, 0.18], c: BOOK_COLORS[(b + si * 2 + ci) % 3] });
    L.edges.push({ p: toWorld(cx, cz, ry, lx, sy + 0.02 + bh / 2, 0.056), r: [0, ry, 0], s: [0.038, bh * 0.9, 0.188] });
  } });
  sh.push({ p: [cx, 0.015, cz], r: [0, ry, 0], s: [w * 1.42, 1, d * 2.25] });
}
function pushCooler(cx, cz, ry, r, h, isCold, L, sh) {
  L.bodies.push({ p: [cx, 0.15 + (h - 0.28) / 2, cz], s: [r, h - 0.28, r] });
  L.bases.push({ p: [cx, 0.075, cz], s: [r * 1.07, 0.15, r * 1.07] }, { p: toWorld(cx, cz, ry, 0, 0.2, r * 0.86), r: [0, ry, 0], s: [0.18, 0.04, 0.18] });
  L.lids.push({ p: [cx, h - 0.075, cz], s: [r * 1.07, 0.11, r * 1.07] }, { p: [cx, h - 0.005, cz], s: [r * 0.56, 0.05, r * 0.56] });
  L.taps.push({ p: toWorld(cx, cz, ry, 0, 0.42, r + 0.05), r: [0, ry, 0], s: [0.07, 0.06, 0.13] }, { p: toWorld(cx, cz, ry, 0, 0.37, r + 0.095), r: [0, ry, 0], s: [0.036, 0.08, 0.036] }, { p: toWorld(cx, cz, ry, 0, 0.49, r + 0.075), r: [0, ry, 0], s: [0.08, 0.065, 0.025] });
  (isCold ? L.cold : L.warm).push({ p: [cx, 0.72, cz], r: [0, ry, 0], s: [r + 0.009, 0.27, r + 0.009] });
  const cs = haramDetails.contactShadows?.coolerSize || 0.94; sh.push({ p: [cx, 0.015, cz], s: [cs, 1, cs] });
}
const addCupHolder = (x, z, L, sh) => { L.bases.push({ p: [x, 0.04, z], s: [0.16, 0.08, 0.16] }, { p: [x, 1.14, z], s: [0.1, 0.05, 0.1] }); L.cups.push({ p: [x, 0.59, z], s: [0.082, 1.04, 0.082] }); L.stacks.push({ p: [x, 0.48, z], s: [0.064, 0.74, 0.064] }); sh.push({ p: [x, 0.015, z], s: [0.46, 1, 0.46] }); };
const emitCab = (t, mats, L, box) => { if (L.wood.length) t.add(makeInstanced(box, mats.walnutWood, L.wood), makeInstanced(box, mats.antiqueBrass, L.trims, false, true), makeInstanced(box, stdMat('#fff', 0.52, 0.08), L.books, false, true), makeInstanced(box, mats.antiqueBrass, L.edges, false, false)); };
function emitCoolers(t, mats, L, box, bCold, bWarm) {
  if (!L.bodies.length) return;
  const bg = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true, -0.62, 1.24), cyl = (a, b, s = 16) => new THREE.CylinderGeometry(a, b, 1, s);
  const out = [makeInstanced(cyl(1, 1.02, 18), stdMat('#f0e9da', 0.34, 0.04), L.bodies), makeInstanced(cyl(1, 1.04), stdMat('#27221d', 0.56, 0.22), L.bases, false, true), makeInstanced(cyl(0.98, 1.02, 18), stdMat('#2c221a', 0.38, 0.16), L.lids), makeInstanced(box, mats.antiqueBrass, L.taps, false, false)];
  if (L.cold.length) out.push(makeInstanced(bg, stdMat('#fff', 0.32, 0, { map: bCold }), L.cold, false, false));
  if (L.warm.length) out.push(makeInstanced(bg, stdMat('#fff', 0.32, 0, { map: bWarm }), L.warm, false, false));
  if (L.cups.length) out.push(makeInstanced(cyl(1, 1, 12), stdMat('#dff0f5', 0.18, 0, { transparent: true, opacity: 0.72 }), L.cups, false, true));
  if (L.stacks.length) out.push(makeInstanced(cyl(1, 0.92, 12), stdMat('#faf8f2', 0.65), L.stacks, false, true));
  if (L.bins.length) out.push(makeInstanced(cyl(1, 0.86, 14), stdMat('#1b4332', 0.62), L.bins));
  t.add(...out);
}

function buildPropsAndSignage(group, mats, opts, colliders, interactables, markers, shadows, box, bCold, bWarm) {
  const cL = { wood: [], trims: [], books: [], edges: [] }, zL = { bodies: [], lids: [], bases: [], taps: [], cold: [], warm: [], cups: [], stacks: [], bins: [] };
  (haramDetails.quranCabinets || []).forEach((cab, ci) => {
    const [cx, , cz] = cab.position, ry = cab.rotationY || 0, [w, h, d] = cab.size || [1.22, 1.46, 0.42];
    pushCabinet(cx, cz, ry, [w, h, d], ci, cL, shadows);
    const hx = (Math.abs(Math.cos(ry)) * w + Math.abs(Math.sin(ry)) * d) / 2 + 0.06, hz = (Math.abs(Math.sin(ry)) * w + Math.abs(Math.cos(ry)) * d) / 2 + 0.06;
    colliders.push({ minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz }); addHitbox(group, [w + 0.12, h + 0.12, d + 0.18], [cx, h / 2, cz], ry, { id: cab.id, actionType: 'quran', name: 'دولاب مصاحف' }, interactables);
  });
  (haramDetails.zamzamStations || []).forEach((st) => {
    const [sx, sz] = st.start, [dx, dz] = st.step, ry = st.rotationY || 0, r = st.coolerRadius || 0.34, h = st.coolerHeight || 1.12;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const pad = (x, z, p) => { minX = Math.min(minX, x - p); maxX = Math.max(maxX, x + p); minZ = Math.min(minZ, z - p); maxZ = Math.max(maxZ, z + p); };
    for (let i = 0; i < st.count; i++) {
      const cx = sx + dx * i, cz = sz + dz * i, cold = i < Math.ceil(st.count / 2);
      pushCooler(cx, cz, ry, r, h, cold, zL, shadows); pad(cx, cz, r + 0.06);
      addHitbox(group, [r * 2.1, h + 0.1, r * 2.1], [cx, h / 2, cz], ry, { id: `${st.id}_${i}`, actionType: 'zamzam', name: cold ? 'ماء زمزم مبرد' : 'ماء زمزم غير مبرد' }, interactables);
    }
    const cupX = sx - dx * 0.78, cupZ = sz - dz * 0.78, binX = sx + dx * (st.count - 0.22), binZ = sz + dz * (st.count - 0.22);
    addCupHolder(cupX, cupZ, zL, shadows); zL.bins.push({ p: [binX, 0.34, binZ], s: [0.21, 0.68, 0.21] }); shadows.push({ p: [binX, 0.015, binZ], s: [0.58, 1, 0.58] });
    pad(cupX, cupZ, 0.2); pad(binX, binZ, 0.26); colliders.push({ minX, maxX, minZ, maxZ });
  });
  emitCab(group, mats, cL, box); emitCoolers(group, mats, zL, box, bCold, bWarm);
  const { existingHumans = [], humanLife, makeHumanPlaceholder, seatedStudentGlb, teacherGlb, buildInstancedGlb, cloneGroundedGlb } = opts;
  const rahls = [], pages = [], covers = [], emissives = [], stInst = [], cs = haramDetails.contactShadows || {}, sitSz = cs.humanSitSize || 1.18;
  const ringGeo = new THREE.RingGeometry(0.42, 0.56, 28), ringMat = new THREE.MeshBasicMaterial({ color: '#e6c26b', transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const addRahl = ([rx, , rz], ry) => { [-0.6, 0.6].forEach((tz) => rahls.push({ p: [rx, 0.14, rz], r: [0, ry, tz], s: [0.022, 0.34, 0.24] })); [-1, 1].forEach((s) => { const p = toWorld(rx, rz, ry, s * 0.072, 0.23, 0); covers.push({ p, r: [0, ry, s * 0.48], s: [0.16, 0.012, 0.23] }); pages.push({ p: [p[0], p[1] + 0.011, p[2]], r: [0, ry, s * 0.48], s: [0.148, 0.012, 0.215] }); }); };
  const spawnSit = (id, pos, ry, color, glb) => {
    if (opts.spawnHuman) {
      opts.spawnHuman({ position: pos, rotationY: ry, posture: 'read', kind: 'scholar', seed: pos[0] * 3.1 + pos[2] });
      colliders.push({ minX: pos[0] - 0.34, maxX: pos[0] + 0.34, minZ: pos[2] - 0.34, maxZ: pos[2] + 0.34 });
      shadows.push({ p: [pos[0], 0.015, pos[2]], s: [sitSz, 1, sitSz] });
      return;
    }
    const a = glb && cloneGroundedGlb ? cloneGroundedGlb(glb, { posture: 'sitting' }) : makeHumanPlaceholder({ posture: 'sitting', color }, 'human');
    a.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const h = new THREE.Group(); h.position.set(...pos); h.rotation.y = ry || 0; h.userData = { id, kind: 'human' }; h.add(a); group.add(h);
    humanLife?.register(h, a, glb?.animations || [], { posture: 'sitting' }); colliders.push({ minX: pos[0] - 0.34, maxX: pos[0] + 0.34, minZ: pos[2] - 0.34, maxZ: pos[2] + 0.34 }); shadows.push({ p: [pos[0], 0.015, pos[2]], s: [sitSz, 1, sitSz] });
  };
  existingHumans.forEach((h) => { const sz = h.posture === 'sitting' || h.posture === 'prostrating' ? sitSz : (cs.humanStandSize || 0.96); shadows.push({ p: [h.position[0], h.position[2] > 6 ? 0.012 : 0.015, h.position[2]], s: [sz, 1, sz] }); });
  (haramDetails.tahfeezCircles || []).forEach((c) => {
    const tp = c.teacher.position, seat = c.playerSeat?.position || [tp[0] - 0.35, 0, tp[2] + 1.55];
    if (!existingHumans.some((h) => Math.hypot(h.position[0] - tp[0], h.position[2] - tp[2]) < 0.5)) spawnSit(`${c.id}_teacher`, tp, c.teacher.rotationY, '#e3ddd0', teacherGlb);
    if (c.teacherRahl) addRahl(c.teacherRahl, c.teacher.rotationY || 0);
    (c.students || []).forEach((st, i) => {
      if (!opts.spawnHuman && seatedStudentGlb && buildInstancedGlb) { stInst.push({ pos: st.position, rotY: st.rotationY || 0 }); colliders.push({ minX: st.position[0] - 0.34, maxX: st.position[0] + 0.34, minZ: st.position[2] - 0.34, maxZ: st.position[2] + 0.34 }); shadows.push({ p: [st.position[0], 0.015, st.position[2]], s: [sitSz, 1, sitSz] }); }
      else spawnSit(st.id, st.position, st.rotationY, STUDENT_COLORS[i % STUDENT_COLORS.length]);
      if (st.rahl) addRahl(st.rahl, st.rotationY || 0);
    });
    addHitbox(group, [3.2, 1.35, 3.2], [tp[0], 0.68, tp[2] - 0.35], 0, { id: c.id, actionType: 'tahfeez', name: c.name, seatPosition: seat, lookTarget: tp }, interactables);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(seat[0], 0.025, seat[2]); group.add(ring); markers.push(ring);
  });
  if (stInst.length) group.add(buildInstancedGlb(seatedStudentGlb, stInst, { ground: true }).group);
  if (rahls.length) group.add(makeInstanced(box, mats.walnutWood, rahls), makeInstanced(box, stdMat('#144b30', 0.6), covers, false, true), makeInstanced(box, stdMat('#f7eed6', 0.78), pages, false, true));
  const rc = haramDetails.sanctuaryDetails?.rawdahCarpet;
  if (rc) { const rp = new THREE.Mesh(new THREE.PlaneGeometry(rc.size[0], rc.size[1]), mats.rawdahCarpet); rp.rotation.x = -Math.PI / 2; rp.position.set(rc.center[0], 0.011, rc.center[1]); rp.receiveShadow = true; group.add(rp); }
  (haramDetails.signage?.directional || []).forEach((s) => {
    const tex = makeSignTex(s), [w, h] = s.size || [1.5, 0.42], mat = stdMat('#fff', 0.3, 0, { map: tex, emissive: '#e6ffef', emissiveMap: tex, emissiveIntensity: 0.55 });
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); g.position.set(...s.position); g.rotation.y = s.rotationY || 0; face.position.z = 0.035;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06), mats.antiqueBrass), face); group.add(g); emissives.push(mat);
  });
  const pc = haramDetails.signage?.prayerClock; let updateClock = () => {};
  if (pc) {
    const { ctx, tex } = makeCanvasTex(640, 360, () => {}), rows = [['الفجر', pc.times.fajr], ['الظهر', pc.times.dhuhr], ['العصر', pc.times.asr], ['المغرب', pc.times.maghrib], ['العشاء', pc.times.isha]];
    const draw = () => { const n = new Date(), p2 = (v) => String(v).padStart(2, '0'); ctx.fillStyle = '#071711'; ctx.fillRect(0, 0, 640, 360); ctx.strokeStyle = '#d7b35d'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 620, 340); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8c878'; ctx.font = '700 30px "Amiri","Geeza Pro",serif'; ctx.fillText(pc.titleAr, 320, 48); ctx.fillStyle = '#fff0b8'; ctx.font = '700 72px ui-monospace,monospace'; ctx.fillText(`${p2(n.getHours())}:${p2(n.getMinutes())}:${p2(n.getSeconds())}`, 320, 134); rows.forEach(([l, v], i) => { const x = 568 - i * 124; ctx.fillStyle = '#9fd9bc'; ctx.font = '700 24px "Geeza Pro",sans-serif'; ctx.fillText(l, x, 240); ctx.fillStyle = '#ffd670'; ctx.font = '700 26px ui-monospace,monospace'; ctx.fillText(v, x, 286); }); tex.needsUpdate = true; };
    draw();
    const mat = stdMat('#fff', 0.2, 0, { map: tex, emissive: '#ffebb3', emissiveMap: tex, emissiveIntensity: 0.85 }), [w, h] = pc.size || [1.48, 0.86], g = new THREE.Group(), rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.04), mats.antiqueBrass), face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    g.position.set(...pc.position); g.rotation.y = pc.rotationY || 0; rim.position.z = -0.01; face.position.z = 0.045; g.add(rim, new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.08), mats.walnutWood), face); group.add(g); emissives.push(mat);
    let lastSec = -1; updateClock = () => { const s = new Date().getSeconds(); if (s !== lastSec) { lastSec = s; draw(); } };
  }
  return { updateClock, emissives };
}

export function buildHaramDetails(opts) {
  const group = new THREE.Group(), mats = createHaramMaterials(opts.renderer), box = new THREE.BoxGeometry(1, 1, 1);
  const colliders = [], interactables = [], markers = [], shadows = [], cs = haramDetails.contactShadows || {};
  const bCold = makeCoolerBadgeTex(true), bWarm = makeCoolerBadgeTex(false), shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ map: makeContactShadowTex(), transparent: true, depthWrite: false, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -2 });
  (haramDetails.interiorGrid?.columns || []).forEach(([x, z]) => shadows.push({ p: [x, 0.015, z], s: [cs.columnSize || 1.78, 1, cs.columnSize || 1.78] }));
  (haramDetails.umbrellaPositions || []).forEach(({ x, z }) => shadows.push({ p: [x, 0.012, z], s: [cs.umbrellaSize || 1.86, 1, cs.umbrellaSize || 1.86] }));
  const { updateClock, emissives } = buildPropsAndSignage(group, mats, opts, colliders, interactables, markers, shadows, box, bCold, bWarm);
  if (shadows.length) group.add(makeInstanced(shadowGeo, shadowMat, shadows, false, false));
  let upgraded = false;
  const upgradeLegacy = (parent) => parent.children.forEach((h) => {
    const f = h.children?.[0]; if (!f?.isMesh || h.userData?.kind !== 'prop') return;
    if (h.userData.id === 'quran_shelf' && f.geometry?.type === 'BoxGeometry') { h.remove(f); const L = { wood: [], trims: [], books: [], edges: [] }, sh = []; pushCabinet(0, 0, 0, [1.32, 1.52, 0.44], 7, L, sh); emitCab(h, mats, L, box); h.add(makeInstanced(shadowGeo, shadowMat, sh, false, false)); }
    else if (h.userData.id === 'zamzam_cooler' && f.geometry?.type === 'CylinderGeometry') { h.remove(f); const L = { bodies: [], lids: [], bases: [], taps: [], cold: [], warm: [], cups: [], stacks: [], bins: [] }, sh = []; pushCooler(0, 0, 0, 0.34, 1.14, true, L, sh); addCupHolder(0.56, 0, L, sh); emitCoolers(h, mats, L, box, bCold, bWarm); h.add(makeInstanced(shadowGeo, shadowMat, sh, false, false)); }
  });
  return { group, colliders, interactables, markers, setLightingState: (glow) => { const g = Math.max(0.25, glow ?? 1); emissives.forEach((m) => { m.emissiveIntensity = 0.45 + g * 0.4; }); }, update: () => { if (!upgraded && group.parent) { upgraded = true; upgradeLegacy(group.parent); } updateClock(); } };
}
