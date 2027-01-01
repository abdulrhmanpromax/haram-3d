import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import haramDetails from '../data/haramDetails.json';
import { buildHaramArchitecture } from './haramArchitecture.js';
import { buildHaramDetails, createHumanLifeController } from './haramDetails.js';
import { createHaramMaterials } from './materials.js';
const HUMAN_HEIGHT_M = 1.74;
const _pq = new THREE.Quaternion();
function rotateBoneWorld(bone, axisWorld, angle) {
  if (!bone?.parent) return;
  bone.parent.getWorldQuaternion(_pq);
  const q = new THREE.Quaternion().setFromAxisAngle(axisWorld, angle);
  bone.quaternion.premultiply(_pq.clone().invert().multiply(q).multiply(_pq));
  bone.updateMatrixWorld(true);
}
// Rigs ship in an A-pose with no animation clips: settle the arms into a natural rest pose.
function poseHumanRest(root) {
  const up = root.getObjectByName('upperarm_l') || root.getObjectByName('upperarm_r');
  if (!up) return;
  const box = new THREE.Box3().setFromObject(root);
  if (!(box.max.y - box.min.y > 1.6)) return; // seated / prostrating rigs are already authored in pose
  root.updateMatrixWorld(true);
  const down = new THREE.Vector3(0, -1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), axis = new THREE.Vector3();
  for (const [upper, lower] of [['upperarm_l', 'lowerarm_l'], ['upperarm_r', 'lowerarm_r']]) {
    const upBone = root.getObjectByName(upper), lowBone = root.getObjectByName(lower);
    if (!upBone || !lowBone) continue;
    a.setFromMatrixPosition(upBone.matrixWorld);
    b.setFromMatrixPosition(lowBone.matrixWorld);
    const dir = b.sub(a).normalize();
    axis.crossVectors(dir, down);
    if (axis.lengthSq() < 1e-6) continue;
    axis.normalize();
    const angleToDown = Math.acos(THREE.MathUtils.clamp(dir.dot(down), -1, 1));
    const target = angleToDown - 0.16; // keep a small gap between arm and body
    if (target < 0.08) continue;
    rotateBoneWorld(upBone, axis, target);
    rotateBoneWorld(lowBone, axis, 0.18); // slight elbow bend so the arms are not ramrod straight
  }
}
// Character rigs are authored ~3 units tall while the architecture is in metres.
function normalizeHumanHeight(root) {
  if (!root.getObjectByName('upperarm_l')) return;
  const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y;
  if (!isFinite(h) || h < 1.95) return;
  root.scale.multiplyScalar(HUMAN_HEIGHT_M / h);
  root.updateMatrixWorld(true);
}
const GLB_MAGIC = 0x46546c67, DUMMY = new THREE.Object3D(), VEC = new THREE.Vector3(), REL = new THREE.Matrix4(), INV = new THREE.Matrix4();
const ITEM_ACTION_MAP = { quran_shelf: 'quran', tahfeez_teacher: 'tahfeez', zamzam_cooler: 'zamzam' };
const stdMat = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const enableShadows = (root) => root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
const toScale3 = (s) => (Array.isArray(s) ? s : [s ?? 1, s ?? 1, s ?? 1]);
const pushBoxCol = (list, [px, , pz], [cw, cd]) => list.push({ minX: px - cw / 2, maxX: px + cw / 2, minZ: pz - cd / 2, maxZ: pz + cd / 2 });

function bakeGlbParts(root, cache) {
  if (cache.has(root)) return cache.get(root);
  root.updateMatrixWorld(true); INV.copy(root.matrixWorld).invert();
  const parts = [], box = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const geo = o.geometry.clone();
    if (o.isSkinnedMesh && o.skeleton) {
      o.skeleton.update();
      const pos = geo.attributes.position, arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { VEC.fromBufferAttribute(pos, i); o.applyBoneTransform(i, VEC); arr[i * 3] = VEC.x; arr[i * 3 + 1] = VEC.y; arr[i * 3 + 2] = VEC.z; }
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeVertexNormals();
    }
    REL.multiplyMatrices(INV, o.matrixWorld); geo.applyMatrix4(REL); geo.computeBoundingBox();
    if (geo.boundingBox) box.union(geo.boundingBox);
    parts.push({ geo, mat: o.material });
  });
  const res = { parts, box }; cache.set(root, res); return res;
}

function makePlaceholder(item, kind, mats) {
  if (kind === 'human') {
    const g = new THREE.Group(), h = item.posture === 'prostrating' ? 0.52 : item.posture === 'sitting' ? 0.85 : 1.38;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, h, 14), stdMat(item.color || '#ded7c8', 0.82)); body.position.y = h / 2;
    const head = new THREE.Group(); head.name = 'head'; head.position.y = h + 0.18;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), stdMat('#f4f1ea', 0.78)); cap.position.y = 0.02;
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), stdMat('#d7b799', 0.72)), cap);
    g.add(body, head); g.userData.head = head; return g;
  }
  const [sx, sy, sz] = item.fallbackSize || item.size || [0.9, 1.2, 0.6];
  if (item.type === 'mihrab') {
    const g = new THREE.Group(), fr = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz * 0.5), mats.goldOrnament), ni = new THREE.Mesh(new THREE.CylinderGeometry(sx * 0.3, sx * 0.3, sy * 0.78, 16, 1, false, 0, Math.PI), stdMat('#0d2a20', 0.7));
    fr.position.set(0, sy / 2, -sz * 0.2); ni.position.set(0, sy * 0.42, 0.05); g.add(fr, ni); return g;
  }
  const geo = item.type === 'zamzam_cooler' ? new THREE.CylinderGeometry(sx * 0.45, sx * 0.48, sy, 16) : new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geo, item.type === 'minbar' ? mats.walnutWood : stdMat(item.color || '#8a6b48', 0.6)); mesh.position.y = sy / 2; return mesh;
}

export async function loadHaramWorld(scene, config, options = {}) {
  const group = new THREE.Group(), colliders = [], interactables = [], markers = [], chandMats = [];
  const humanLife = createHumanLifeController(), mats = createHaramMaterials(options.renderer);
  const glbCache = new Map(), bakeCache = new WeakMap();
  const draco = new DRACOLoader().setDecoderPath(config.dracoDecoderPath), loader = new GLTFLoader().setDRACOLoader(draco);

  const loadGlb = (url) => {
    if (!url) return Promise.resolve(null);
    if (glbCache.has(url)) return glbCache.get(url);
    const task = fetch(url).then(async (res) => {
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 12 || new DataView(buf).getUint32(0, true) !== GLB_MAGIC) return null;
      return await new Promise((resolve) => loader.parse(buf, '', (g) => {
        try { poseHumanRest(g.scene); normalizeHumanHeight(g.scene); }
        catch (err) { console.warn('[haram] rig rest pose skipped', err); }
        resolve({ scene: g.scene, animations: g.animations || [] });
      }, () => resolve(null)));
    }).catch(() => null);
    glbCache.set(url, task); return task;
  };

  const buildInstancedGlb = (loaded, items, { ground = true, cast = true, recv = true } = {}) => {
    const { parts, box } = bakeGlbParts(loaded.scene, bakeCache), out = new THREE.Group(), minY = isFinite(box.min.y) ? box.min.y : 0;
    for (const { geo, mat } of parts) {
      const m = new THREE.InstancedMesh(geo, mat, items.length); m.castShadow = cast; m.receiveShadow = recv;
      items.forEach((it, i) => {
        const sc = toScale3(it.scale), yOff = ground ? -minY * sc[1] : (it.yOff || 0);
        DUMMY.position.set(it.pos[0], it.pos[1] + yOff, it.pos[2]); DUMMY.rotation.set(0, it.rotY || 0, 0); DUMMY.scale.set(...sc); DUMMY.updateMatrix(); m.setMatrixAt(i, DUMMY.matrix);
      });
      m.instanceMatrix.needsUpdate = true; out.add(m);
    }
    return { group: out, box };
  };
  const cloneGroundedGlb = (loaded, item) => {
    const asset = cloneSkeleton(loaded.scene), sc = toScale3(item.scale), { box } = bakeGlbParts(loaded.scene, bakeCache), base = loaded.scene.scale;
    asset.scale.set(base.x * sc[0], base.y * sc[1], base.z * sc[2]); if (isFinite(box.min.y) && Math.abs(box.min.y) < 10) asset.position.y -= box.min.y * sc[1];
    enableShadows(asset); return asset;
  };
  const archCfg = config.architecture || {}, circles = haramDetails.tahfeezCircles || [];
  const [hallGlb, chandGlb, rawdahGlb, seatedStudentGlb, teacherGlb] = await Promise.all([
    loadGlb(config.scene.hallModel), loadGlb(archCfg.chandelierModel || haramDetails.sanctuaryDetails?.chandelierModel),
    loadGlb(archCfg.rawdahScreen?.model), loadGlb(circles[0]?.studentModel || './humans/seated_student.glb'), loadGlb(circles[0]?.teacherModel || './humans/tahfeez_teacher.glb'),
    ...(archCfg.pieces || []).map((p) => loadGlb(p.model)), ...(config.humans || []).map((h) => loadGlb(h.model)), ...(config.props || []).map((p) => loadGlb(p.model)),
  ]);
  let arch = null;
  if (hallGlb) {
    enableShadows(hallGlb.scene); group.add(hallGlb.scene);
    config.walls.forEach(({ minX, maxX, minZ, maxZ }) => colliders.push({ minX, maxX, minZ, maxZ }));
    const colR = config.columns.radius + 0.08; config.columns.positions.forEach(([cx, cz]) => colliders.push({ minX: cx - colR, maxX: cx + colR, minZ: cz - colR, maxZ: cz + colR }));
  } else { arch = buildHaramArchitecture(config, options.renderer); group.add(arch.group); colliders.push(...arch.colliders); }
  const chs = haramDetails.interiorGrid?.chandeliers || [];
  if (chandGlb && chs.length) {
    if (arch) arch.group.children.slice(-5).forEach((c) => { if (c.isInstancedMesh && /^(Cylinder|Torus|Sphere)Geometry$/.test(c.geometry?.type)) arch.group.remove(c); });
    const { box } = bakeGlbParts(chandGlb.scene, bakeCache), ceilY = config.scene.hall.ceilingHeight, baseS = 2.0 / Math.max(0.15, box.max.y - box.min.y), rods = [];
    const items = chs.map((c) => {
      const s = baseS * (c.scale || 1), topY = Math.min(ceilY - 0.05, c.hangY + (box.max.y - box.min.y) * s);
      if (ceilY - topY > 0.08) rods.push({ pos: [c.x, (ceilY + topY) / 2, c.z], scale: [1, ceilY - topY, 1] });
      return { pos: [c.x, 0, c.z], yOff: topY - box.max.y * s, rotY: 0, scale: s };
    });
    const inst = buildInstancedGlb(chandGlb, items, { ground: false, cast: false, recv: false });
    inst.group.traverse((o) => { const m = o.isMesh && o.material; if (m?.emissive && (m.emissive.getHex() > 0 || m.transparent || m.opacity < 0.99 || /glass|lamp|bulb|glow|light|shade/i.test(m.name || ''))) chandMats.push(m); });
    group.add(inst.group);
    if (rods.length) { const rm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), mats.antiqueBrass, rods.length); rods.forEach((r, i) => { DUMMY.position.set(...r.pos); DUMMY.rotation.set(0, 0, 0); DUMMY.scale.set(...r.scale); DUMMY.updateMatrix(); rm.setMatrixAt(i, DUMMY.matrix); }); rm.instanceMatrix.needsUpdate = true; group.add(rm); }
  }
  for (const p of archCfg.pieces || []) {
    const loaded = await loadGlb(p.model), asset = loaded ? cloneGroundedGlb(loaded, p) : makePlaceholder(p, 'arch', mats); enableShadows(asset);
    const holder = new THREE.Group(); holder.position.set(...p.position); holder.rotation.y = p.rotationY || 0; holder.add(asset); group.add(holder);
    if (p.collider) pushBoxCol(colliders, p.position, p.collider);
  }
  const rCfg = archCfg.rawdahScreen;
  if (rCfg?.instances?.length) {
    const items = rCfg.instances.map((it) => ({ pos: it.position, rotY: it.rotationY, scale: it.scale }));
    if (rawdahGlb) group.add(buildInstancedGlb(rawdahGlb, items, { ground: true }).group);
    else { const [sx, sy, sz] = rCfg.fallbackSize || [4.16, 4.2, 0.35], m = new THREE.InstancedMesh(new THREE.BoxGeometry(sx, sy, sz), mats.goldOrnament, items.length); items.forEach((it, i) => { DUMMY.position.set(it.pos[0], sy / 2, it.pos[2]); DUMMY.rotation.set(0, it.rotY || 0, 0); DUMMY.scale.set(1, 1, 1); DUMMY.updateMatrix(); m.setMatrixAt(i, DUMMY.matrix); }); m.instanceMatrix.needsUpdate = true; group.add(m); }
    rCfg.instances.forEach((it) => { if (it.collider) pushBoxCol(colliders, it.position, it.collider); });
  }
  const ringGeo = new THREE.RingGeometry(0.42, 0.56, 28), ringMat = new THREE.MeshBasicMaterial({ color: '#e6c26b', transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const placeSingle = async (item, kind) => {
    const loaded = await loadGlb(item.model), asset = loaded ? cloneGroundedGlb(loaded, item) : makePlaceholder(item, kind, mats); enableShadows(asset);
    const holder = new THREE.Group(); holder.position.set(...item.position); holder.rotation.y = item.rotationY || 0;
    holder.userData = { id: item.id, name: item.name, kind, actionType: ITEM_ACTION_MAP[item.id] || ITEM_ACTION_MAP[item.type] || null }; holder.add(asset); group.add(holder);
    if (kind === 'human') humanLife.register(holder, asset, loaded?.animations || [], item);
    const r = item.colliderRadius || 0.45; pushBoxCol(colliders, item.position, [r * 2, r * 2]);
    if (item.interactionPoint) { const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(item.position[0], 0.025, item.position[2]); group.add(ring); markers.push(ring); interactables.push(holder); }
  };
  const hGroups = new Map();
  for (const h of config.humans || []) { if (h.interactionPoint) await placeSingle(h, 'human'); else { if (!hGroups.has(h.model)) hGroups.set(h.model, []); hGroups.get(h.model).push(h); } }
  for (const [url, list] of hGroups) {
    const loaded = await loadGlb(url);
    if (loaded && !loaded.animations.length && list.length > 1) {
      group.add(buildInstancedGlb(loaded, list.map((h) => ({ pos: h.position, rotY: h.rotationY, scale: h.scale })), { ground: true }).group);
      list.forEach((h) => pushBoxCol(colliders, h.position, [(h.colliderRadius || 0.42) * 2, (h.colliderRadius || 0.42) * 2]));
    } else for (const h of list) await placeSingle(h, 'human');
  }
  await Promise.all((config.props || []).map((p) => placeSingle(p, 'prop')));
  const details = buildHaramDetails({ renderer: options.renderer, existingHumans: config.humans || [], humanLife, makeHumanPlaceholder: (item) => makePlaceholder(item, 'human', mats), seatedStudentGlb, teacherGlb, buildInstancedGlb, cloneGroundedGlb });
  group.add(details.group); colliders.push(...details.colliders); interactables.push(...details.interactables); markers.push(...details.markers);
  const warmLight = scene.children.find((o) => o.isPointLight && o.position.z < 0) || null;
  const applyLighting = (glow, color) => { arch?.setLightingState(glow, color); details.setLightingState(glow); chandMats.forEach((m) => { m.emissiveIntensity = Math.max(0.25, glow ?? 1); if (color) m.emissive.copy(color); }); };
  options.lighting?.onGlowChange?.((s) => applyLighting(s.glow, s.warmColor)); draco.dispose(); scene.add(group);

  let pulseTime = 0;
  return {
    group, colliders, interactables, usedFallback: !hallGlb, setLightingState: applyLighting,
    update(dt) {
      pulseTime += dt; humanLife.update(dt); details.update(dt);
      const s = 1 + Math.sin(pulseTime * 2.4) * 0.07;
      for (let i = 0; i < markers.length; i++) markers[i].scale.setScalar(s);
      if (!options.lighting && warmLight) applyLighting(THREE.MathUtils.clamp(0.28 + ((warmLight.intensity - 7) / 25) * 2.07, 0.28, 2.35), warmLight.color);
    },
  };
}
