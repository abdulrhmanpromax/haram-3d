import * as THREE from 'three';
import haramDetails from '../data/haramDetails.json';
import { createHaramMaterials } from './materials.js';

const DUMMY = new THREE.Object3D();
const makeInstanced = (geo, mat, items, cast = true, recv = true) => {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.castShadow = cast; mesh.receiveShadow = recv;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    DUMMY.position.set(...it.p); DUMMY.scale.set(...(it.s || [1, 1, 1]));
    if (it.look) DUMMY.lookAt(...it.look); else DUMMY.rotation.set(...(it.r || [0, 0, 0]));
    DUMMY.updateMatrix(); mesh.setMatrixAt(i, DUMMY.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true; return mesh;
};
const addBox = (group, size, pos, mat, cast = true, recv = true, ry = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = recv;
  group.add(m); return m;
};

function makePointedArchGeo(h, depth) {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(-0.5, h); s.lineTo(0.5, h); s.lineTo(0.5, 0); s.lineTo(0.46, 0);
  s.quadraticCurveTo(0.43, h * 0.62, 0, h * 0.8); s.quadraticCurveTo(-0.43, h * 0.62, -0.46, 0); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, -depth / 2); return geo;
}

function makeGateSignTexture(gate) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c271d'; ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#d7b35d'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 496, 144);
  ctx.lineWidth = 2; ctx.strokeRect(18, 18, 476, 124);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5d6'; ctx.font = '700 54px "Amiri","Geeza Pro",serif'; ctx.fillText(gate.labelAr || `باب ${gate.number}`, 256, 60);
  ctx.fillStyle = '#e8c878'; ctx.font = '600 32px system-ui,-apple-system,sans-serif'; ctx.fillText(gate.labelEn || `Gate ${gate.number}`, 256, 114);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function buildCourtyard(group, config, mats, colliders) {
  const { courtyard: cy } = config.scene, sp = haramDetails.umbrellaSpec, list = haramDetails.umbrellaPositions;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(cy.maxX - cy.minX, cy.maxZ - cy.minZ), mats.sahnMarble);
  floor.rotation.x = -Math.PI / 2; floor.position.set((cy.minX + cy.maxX) / 2, 0, (cy.minZ + cy.maxZ) / 2);
  floor.receiveShadow = true; group.add(floor);
  const fabric = new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide, envMapIntensity: 0.72 });
  const topR = sp.canopySpan / Math.SQRT2, canH = sp.canopyTopY - sp.canopyBottomY, poleH = sp.poleHeight - sp.baseHeight, ribs = [];
  list.forEach(({ x, z }) => {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      ribs.push({ p: [x + Math.cos(a) * 1.72, sp.lightY + 0.64, z + Math.sin(a) * 1.72], look: [x + Math.cos(a) * 3.44, sp.canopyTopY - 0.04, z + Math.sin(a) * 3.44] });
    }
    colliders.push({ minX: x - sp.colliderHalf, maxX: x + sp.colliderHalf, minZ: z - sp.colliderHalf, maxZ: z + sp.colliderHalf });
  });
  group.add(
    makeInstanced(new THREE.BoxGeometry(sp.baseSize, sp.baseHeight, sp.baseSize), mats.columnMarble, list.map(({ x, z }) => ({ p: [x, sp.baseHeight / 2, z] }))),
    makeInstanced(new THREE.BoxGeometry(sp.baseSize + 0.08, 0.14, sp.baseSize + 0.08), mats.antiqueBrass, list.map(({ x, z }) => ({ p: [x, sp.baseHeight + 0.07, z] }))),
    makeInstanced(new THREE.CylinderGeometry(sp.poleRadius, sp.poleRadius * 1.08, poleH, 12), mats.columnMarble, list.map(({ x, z }) => ({ p: [x, sp.baseHeight + poleH / 2, z] }))),
    makeInstanced(new THREE.CylinderGeometry(topR, 0.36, canH, 4, 1, true), fabric, list.map(({ x, z }) => ({ p: [x, sp.canopyBottomY + canH / 2, z], r: [0, Math.PI / 4, 0] })), true, false),
    makeInstanced(new THREE.CylinderGeometry(0.32, topR, 0.28, 4), fabric, list.map(({ x, z }) => ({ p: [x, sp.canopyTopY + 0.14, z], r: [0, Math.PI / 4, 0] })), true, false),
    makeInstanced(new THREE.CylinderGeometry(0.42, 0.32, 0.16, 8), mats.chandelierGlow, list.map(({ x, z }) => ({ p: [x, sp.lightY, z] })), false, false),
    makeInstanced(new THREE.BoxGeometry(0.08, 0.11, 3.68), mats.antiqueBrass, ribs, true, false)
  );
}

function buildFacadeAndGate(group, config, mats) {
  const g = haramDetails.gateConfig, [gx, , gz] = g.threshold, lintelH = config.scene.hall.ceilingHeight - g.height;
  addBox(group, [g.width + 0.4, lintelH, g.depth], [gx, g.height + lintelH / 2, gz], mats.columnMarble);
  addBox(group, [g.width + 0.2, g.thresholdHeight, g.thresholdDepth], [gx, g.thresholdHeight / 2, gz], mats.antiqueBrass, false, true);
  addBox(group, [g.width + 0.6, 0.22, g.depth + 0.18], [gx, g.height + 0.11, gz], mats.antiqueBrass);
  [-1, 1].forEach((side) => {
    addBox(group, [0.28, g.height, g.depth + 0.16], [gx + side * (g.width / 2 - 0.14), g.height / 2, gz], mats.antiqueBrass);
    addBox(group, [g.doorLeafWidth, g.doorLeafHeight, g.doorThickness], [gx + side * (g.width / 2 - 0.22), g.doorLeafHeight / 2, gz - 1.05], mats.antiqueBrass, true, true, -side * (Math.PI / 2 + 0.08));
  });
  const signTex = makeGateSignTexture(g);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffe1a1', emissiveMap: signTex, emissiveIntensity: 0.72, roughness: 0.28 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(g.sign.width, g.sign.height), signMat);
  sign.position.set(...g.sign.position);
  addBox(group, [g.sign.width + 0.14, g.sign.height + 0.14, 0.08], [g.sign.position[0], g.sign.position[1], g.sign.position[2] - 0.05], mats.antiqueBrass, false, false);
  const arches = g.facadeArchXs.map((ax) => ({ p: [ax, 2.75, gz + g.depth / 2 + 0.07], s: [2.8, 1, 1] }));
  group.add(sign, makeInstanced(makePointedArchGeo(2.25, 0.14), mats.antiqueBrass, arches, false, true));
  return signMat;
}

function buildInterior(group, config, mats, colliders) {
  const { hall } = config.scene, ig = haramDetails.interiorGrid;
  const hw = hall.maxX - hall.minX, hd = hall.maxZ - hall.minZ, hcx = (hall.minX + hall.maxX) / 2, hcz = (hall.minZ + hall.maxZ) / 2;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), mats.haramCarpet);
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(hcx, 0.006, hcz); carpet.receiveShadow = true;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), new THREE.MeshStandardMaterial({ color: '#ece3d3', roughness: 0.88 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(hcx, hall.ceilingHeight, hcz);
  group.add(carpet, ceil);

  const ventMat = new THREE.MeshStandardMaterial({ color: '#2b241b', roughness: 0.7, metalness: 0.38 });
  const sy = ig.arches.springY, topY = ig.arches.topY, shaftH = sy - ig.acBaseHeight, thick = ig.arches.thickness;
  ig.columns.forEach(([cx, cz]) => colliders.push({ minX: cx - ig.colliderHalf, maxX: cx + ig.colliderHalf, minZ: cz - ig.colliderHalf, maxZ: cz + ig.colliderHalf }));

  const arches = [], goldBands = [], globes = [];
  ig.arches.xRowZs.forEach((z) => { for (let i = 0; i < ig.xLines.length - 1; i++) {
    const mx = (ig.xLines[i] + ig.xLines[i + 1]) / 2, len = ig.xLines[i + 1] - ig.xLines[i];
    arches.push({ p: [mx, sy, z], s: [len, 1, 1] });
    goldBands.push({ p: [mx, sy + 0.035, z], s: [len, 0.075, thick + 0.07] }, { p: [mx, topY - 0.12, z], s: [len, 0.065, thick + 0.05] });
  } });
  ig.arches.zColXs.forEach((x) => { for (let i = 0; i < ig.zLines.length - 1; i++) {
    const mz = (ig.zLines[i] + ig.zLines[i + 1]) / 2, len = Math.abs(ig.zLines[i] - ig.zLines[i + 1]);
    arches.push({ p: [x, sy, mz], r: [0, Math.PI / 2, 0], s: [len, 1, 1] });
    goldBands.push({ p: [x, sy + 0.035, mz], r: [0, Math.PI / 2, 0], s: [len, 0.075, thick + 0.07] }, { p: [x, topY - 0.12, mz], r: [0, Math.PI / 2, 0], s: [len, 0.065, thick + 0.05] });
  } });
  ig.chandeliers.forEach(({ x, z, hangY, scale: s }) => {
    globes.push({ p: [x, hangY - 0.14, z], s: [1.4 * s, 1.4 * s, 1.4 * s] });
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI * 2) / 8; globes.push({ p: [x + Math.cos(a) * 1.05 * s, hangY + 0.08, z + Math.sin(a) * 1.05 * s], s: [s, s, s] }); }
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI * 2) / 6 + 0.25; globes.push({ p: [x + Math.cos(a) * 0.7 * s, hangY + 0.52, z + Math.sin(a) * 0.7 * s], s: [0.9 * s, 0.9 * s, 0.9 * s] }); }
  });

  const cols = ig.columns, chs = ig.chandeliers;
  const colPos = (y, r) => cols.map(([x, z]) => (r ? { p: [x, y, z], r } : { p: [x, y, z] }));
  const tierMeshes = [[0.42, 0.045, 0.85], [0.72, 0.05, 0.44], [1.06, 0.055, 0]].map(([r, t, dy]) =>
    makeInstanced(new THREE.TorusGeometry(r, t, 6, 20), mats.antiqueBrass, chs.map((c) => ({ p: [c.x, c.hangY + dy, c.z], r: [Math.PI / 2, 0, 0], s: [c.scale, c.scale, c.scale] })), false, false)
  );
  group.add(
    makeInstanced(new THREE.CylinderGeometry(ig.acBaseRadius, ig.acBaseRadius * 1.04, ig.acBaseHeight, 12), mats.antiqueBrass, colPos(ig.acBaseHeight / 2)),
    makeInstanced(new THREE.CylinderGeometry(ig.acBaseRadius * 1.02, ig.acBaseRadius * 1.02, 0.42, 12), ventMat, colPos(0.62), false, true),
    makeInstanced(new THREE.CylinderGeometry(ig.columnRadius, ig.columnRadius * 1.03, shaftH, 16), mats.columnMarble, colPos(ig.acBaseHeight + shaftH / 2)),
    makeInstanced(new THREE.TorusGeometry(ig.columnRadius + 0.03, 0.042, 8, 18), mats.antiqueBrass, colPos(sy - 0.14, [Math.PI / 2, 0, 0]), false, true),
    makeInstanced(new THREE.CylinderGeometry(0.47, 0.45, 0.09, 14), ventMat, colPos(sy - 0.05), false, true),
    makeInstanced(new THREE.CylinderGeometry(ig.capitalRadius, ig.columnRadius * 1.06, 0.34, 8), mats.antiqueBrass, colPos(sy + 0.16)),
    makeInstanced(new THREE.TorusGeometry(0.56, 0.034, 8, 16), mats.antiqueBrass, colPos(sy + 0.21, [Math.PI / 2, 0, 0]), false, true),
    makeInstanced(new THREE.BoxGeometry(1.12, 0.11, 1.12), mats.antiqueBrass, colPos(sy + 0.37)),
    makeInstanced(new THREE.BoxGeometry(1.26, 0.11, 1.26), mats.antiqueBrass, colPos(sy + 0.48)),
    makeInstanced(makePointedArchGeo(topY - sy, thick), mats.columnMarble, arches),
    makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.antiqueBrass, goldBands, false, true),
    makeInstanced(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), mats.antiqueBrass, chs.map((c) => ({ p: [c.x, (hall.ceilingHeight + c.hangY) / 2, c.z], s: [1, hall.ceilingHeight - c.hangY, 1] })), false, false),
    ...tierMeshes, makeInstanced(new THREE.SphereGeometry(0.085, 8, 6), mats.chandelierGlow, globes, false, false)
  );
}

export function buildHaramArchitecture(config, renderer) {
  const group = new THREE.Group(), mats = createHaramMaterials(renderer), colliders = [];
  const stiles = [], rails = [], springY = haramDetails.interiorGrid.arches.springY;
  for (const w of config.walls) {
    const sx = w.maxX - w.minX, sz = w.maxZ - w.minZ, cx = (w.minX + w.maxX) / 2, cz = (w.minZ + w.maxZ) / 2;
    addBox(group, [sx, w.height, sz], [cx, w.height / 2, cz], mats.columnMarble);
    if (w.kind === 'interior') {
      addBox(group, [sx + 0.11, 1.56, sz + 0.11], [cx, 0.78, cz], mats.walnutWood, false, true);
      addBox(group, [sx + 0.18, 0.22, sz + 0.18], [cx, 0.11, cz], mats.walnutWood, false, true);
      addBox(group, [sx + 0.19, 0.09, sz + 0.19], [cx, 1.59, cz], mats.walnutWood, false, true);
      rails.push({ p: [cx, 1.66, cz], s: [sx + 0.21, 0.045, sz + 0.21] }, { p: [cx, springY + 0.03, cz], s: [sx + 0.1, 0.075, sz + 0.1] });
      const alongZ = sz > sx, span = alongZ ? sz : sx, count = Math.max(2, Math.floor(span / 2.4));
      for (let i = 0; i <= count; i++) {
        const off = -span / 2 + (i * span) / count;
        stiles.push(alongZ ? { p: [cx, 0.82, cz + off], s: [sx + 0.18, 1.44, 0.14] } : { p: [cx + off, 0.82, cz], s: [0.14, 1.44, sz + 0.18] });
      }
    } else if (w.kind === 'facade') {
      const iz = w.minZ - 0.06;
      addBox(group, [sx, 1.56, 0.12], [cx, 0.78, iz], mats.walnutWood, false, true);
      rails.push({ p: [cx, 1.61, iz - 0.03], s: [sx, 0.05, 0.12] }, { p: [cx, springY + 0.03, iz], s: [sx, 0.075, 0.08] });
    }
    colliders.push({ minX: w.minX, maxX: w.maxX, minZ: w.minZ, maxZ: w.maxZ });
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  if (stiles.length) group.add(makeInstanced(box, mats.walnutWood, stiles, false, true));
  if (rails.length) group.add(makeInstanced(box, mats.antiqueBrass, rails, false, true));
  buildCourtyard(group, config, mats, colliders);
  const signMat = buildFacadeAndGate(group, config, mats);
  buildInterior(group, config, mats, colliders);
  return {
    group, colliders, chandelierMaterial: mats.chandelierGlow,
    setLightingState: (glow, warmColor) => {
      const g = Math.max(0.2, glow ?? 1);
      mats.chandelierGlow.emissiveIntensity = g; signMat.emissiveIntensity = 0.45 + g * 0.45;
      if (warmColor) mats.chandelierGlow.emissive.copy(warmColor);
    },
  };
}
