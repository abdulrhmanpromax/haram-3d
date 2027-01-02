import * as THREE from 'three';
import haramDetails from '../data/haramDetails.json';
import { createHaramMaterials } from './materials.js';
import { buildNabawiLandmarks } from './nabawiLandmarks.js';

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

function buildCourtyardFloor(group, config, mats) {
  const { courtyard: cy } = config.scene;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(cy.maxX - cy.minX, cy.maxZ - cy.minZ), mats.sahnMarble);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((cy.minX + cy.maxX) / 2, 0, (cy.minZ + cy.maxZ) / 2);
  floor.receiveShadow = true;
  group.add(floor);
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
    // ablaq voussoir ring: a slightly larger striped arch sitting just behind the marble one,
    // so only the border of alternating dark/cream blocks shows around the arch edge
    makeInstanced(makePointedArchGeo((topY - sy) * 1.07, thick * 0.8), mats.ablaqArch,
      arches.map((a) => ({ p: [a.p[0], a.p[1] - 0.01, a.p[2] - 0.06], s: [1.15, 1, 1] }))),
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
    addBox(group, [sx, w.height, sz], [cx, w.height / 2, cz], mats.wallMarble);
    if (w.kind === 'interior') {
      // light marble dado with a dark wood skirting, as in the real hall
      addBox(group, [sx + 0.11, 1.5, sz + 0.11], [cx, 0.83, cz], mats.wallMarble, false, true);
      addBox(group, [sx + 0.18, 0.22, sz + 0.18], [cx, 0.11, cz], mats.walnutWood, false, true);
      addBox(group, [sx + 0.19, 0.09, sz + 0.19], [cx, 1.59, cz], mats.walnutWood, false, true);
      rails.push({ p: [cx, 1.66, cz], s: [sx + 0.21, 0.045, sz + 0.21] }, { p: [cx, springY + 0.03, cz], s: [sx + 0.1, 0.075, sz + 0.1] });
      const alongZ = sz > sx, span = alongZ ? sz : sx, count = Math.max(2, Math.floor(span / 2.4));
      const bandH = Math.max(0.8, springY - 1.95);
      // square Kufic panels (real Nabawi mihrab calligraphy, CC BY-SA 4.0 - see CREDITS.md)
      const panelN = Math.max(1, Math.floor(span / 4.6));
      const panelSize = Math.min(1.15, bandH * 0.62);
      for (let i = 0; i < panelN; i++) {
        const off = -span / 2 + (i + 0.5) * (span / panelN);
        const py = 1.95 + bandH * 0.52;
        [-1, 1].forEach((side) => {
          const o = side * (alongZ ? sx / 2 + 0.05 : sz / 2 + 0.05);
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(panelSize, panelSize), mats.calligraphyPanel);
          if (alongZ) { panel.position.set(cx + o, py, cz + off); panel.rotation.y = side * Math.PI / 2; }
          else { panel.position.set(cx + off, py, cz + o); panel.rotation.y = side > 0 ? 0 : Math.PI; }
          group.add(panel);
        });
      }
      [-1, 1].forEach((side) => {
        const off = side * (alongZ ? sx / 2 + 0.02 : sz / 2 + 0.02);
        addBox(group,
          alongZ ? [0.04, bandH, sz + 0.02] : [sx + 0.02, bandH, 0.04],
          alongZ ? [cx + off, 1.95 + bandH / 2, cz] : [cx, 1.95 + bandH / 2, cz + off],
          mats.wallTreatment, false, true);
      });
      for (let i = 0; i <= count; i++) {
        const off = -span / 2 + (i * span) / count;
        stiles.push(alongZ ? { p: [cx, 0.82, cz + off], s: [sx + 0.17, 1.38, 0.07] } : { p: [cx + off, 0.82, cz], s: [0.07, 1.38, sz + 0.17] });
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
  buildCourtyardFloor(group, config, mats);
  const landmarks = buildNabawiLandmarks(config, mats, haramDetails);
  group.add(landmarks.group);
  landmarks.umbrellaPositions.forEach(({ x, z }) => colliders.push({
    minX: x - haramDetails.umbrellaSpec.colliderHalf, maxX: x + haramDetails.umbrellaSpec.colliderHalf,
    minZ: z - haramDetails.umbrellaSpec.colliderHalf, maxZ: z + haramDetails.umbrellaSpec.colliderHalf,
  }));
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
