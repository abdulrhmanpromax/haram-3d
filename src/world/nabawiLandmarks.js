// The parts that make the place unmistakably Al-Masjid an-Nabawi: the green
// dome over the Rawdah, the minarets, the roofline, and the white folding
// umbrellas that open over the courtyard.
import * as THREE from 'three';

const DUMMY = new THREE.Object3D();
const makeInstanced = (geo, mat, items, cast = true, recv = true) => {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  m.castShadow = cast; m.receiveShadow = recv;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    DUMMY.position.set(...it.p);
    DUMMY.rotation.set(...(it.r || [0, 0, 0]));
    DUMMY.scale.set(...(it.s || [1, 1, 1]));
    DUMMY.updateMatrix();
    m.setMatrixAt(i, DUMMY.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
  return m;
};

function landmarkMaterials() {
  return {
    green: new THREE.MeshStandardMaterial({ color: '#1f6b4a', roughness: 0.42, metalness: 0.22, envMapIntensity: 0.9 }),
    greenDark: new THREE.MeshStandardMaterial({ color: '#17543a', roughness: 0.5, metalness: 0.18 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9b45f', roughness: 0.28, metalness: 0.9, envMapIntensity: 1.4 }),
    stone: new THREE.MeshStandardMaterial({ color: '#efe7d6', roughness: 0.55, metalness: 0.02, envMapIntensity: 0.8 }),
    stoneShade: new THREE.MeshStandardMaterial({ color: '#e2d8c3', roughness: 0.6, metalness: 0.02 }),
    canopy: new THREE.MeshStandardMaterial({ color: '#f7f3e8', roughness: 0.66, metalness: 0.02, side: THREE.FrontSide, envMapIntensity: 0.75 }),
    canopyUnder: new THREE.MeshStandardMaterial({ color: '#f6f0e2', emissive: '#fff3da', emissiveIntensity: 0.42, roughness: 0.8, side: THREE.BackSide }),
    glassWarm: new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffc978', emissiveIntensity: 0.9, roughness: 0.3 }),
  };
}

function dome(group, mats, { x, z, y, radius, height, scale = 1 }) {
  const drumH = height * 0.34;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.97, radius, drumH, 28, 1, false), mats.stone);
  drum.position.set(x, y + drumH / 2, z);
  drum.castShadow = true; drum.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.99, radius * 0.99, drumH * 0.16, 28), mats.gold);
  band.position.set(x, y + drumH * 0.86, z);
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.green,
  );
  shell.scale.set(1, (height - drumH) / radius, 1);
  shell.position.set(x, y + drumH, z);
  shell.castShadow = true;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.05, radius * 0.09, radius * 0.5, 10), mats.gold);
  finial.position.set(x, y + height + radius * 0.24, z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.1, 12, 10), mats.gold);
  ball.position.set(x, y + height + radius * 0.52, z);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.15, radius * 0.022, 8, 20, Math.PI * 1.3), mats.gold);
  crescent.position.set(x, y + height + radius * 0.66, z);
  crescent.rotation.z = Math.PI * 0.35;
  group.add(drum, band, shell, finial, ball, crescent);
  void scale;
}

function minaret(group, mats, { x, z, height, base = 1.5 }) {
  const parts = [];
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.62, base, height * 0.62, 8), mats.stone);
  shaft.position.set(x, height * 0.31, z);
  const band1 = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.72, base * 0.72, 0.35, 8), mats.gold);
  band1.position.set(x, height * 0.24, z);
  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(base * 1.15, base * 0.9, 0.5, 8), mats.stone);
  balcony.position.set(x, height * 0.63, z);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(base * 1.1, 0.06, 6, 8), mats.gold);
  rail.position.set(x, height * 0.65, z);
  rail.rotation.x = Math.PI / 2;
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.42, base * 0.52, height * 0.22, 8), mats.stone);
  upper.position.set(x, height * 0.76, z);
  const balcony2 = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.8, base * 0.6, 0.36, 8), mats.stone);
  balcony2.position.set(x, height * 0.88, z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.72, height * 0.11, 8), mats.green);
  cap.position.set(x, height * 0.945, z);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(base * 0.12, 10, 8), mats.gold);
  tip.position.set(x, height * 1.005, z);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(base * 0.18, base * 0.025, 6, 16, Math.PI * 1.35), mats.gold);
  crescent.position.set(x, height * 1.035, z);
  crescent.rotation.z = Math.PI * 0.3;
  parts.push(shaft, band1, balcony, rail, upper, balcony2, cap, tip, crescent);
  parts.forEach((p) => { p.castShadow = true; p.receiveShadow = true; group.add(p); });
}

function umbrella(group, mats, x, z, spec) {
  const span = spec.canopySpan;
  const topR = span / Math.SQRT2;
  const poleH = spec.poleHeight - spec.baseHeight;
  const canH = spec.canopyTopY - spec.canopyBottomY;
  const base = new THREE.Mesh(new THREE.BoxGeometry(spec.baseSize, spec.baseHeight, spec.baseSize), mats.stone);
  base.position.set(x, spec.baseHeight / 2, z);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(spec.baseSize * 0.5, spec.baseSize * 0.62, 0.18, 8), mats.gold);
  collar.position.set(x, spec.baseHeight + 0.05, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(spec.poleRadius, spec.poleRadius * 1.15, poleH, 10), mats.stone);
  pole.position.set(x, spec.baseHeight + poleH / 2, z);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(topR, 0.34, canH, 4, 1, true), mats.canopy);
  canopy.position.set(x, spec.canopyBottomY + canH / 2, z);
  canopy.rotation.y = Math.PI / 4;
  canopy.castShadow = true;
  const under = new THREE.Mesh(new THREE.CylinderGeometry(topR * 0.99, 0.34, canH * 0.98, 4, 1, true), mats.canopyUnder);
  under.position.copy(canopy.position);
  under.rotation.y = Math.PI / 4;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, topR, 0.26, 4), mats.canopy);
  crown.position.set(x, spec.canopyTopY + 0.13, z);
  crown.rotation.y = Math.PI / 4;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.14, 8), mats.glassWarm);
  lamp.position.set(x, spec.lightY, z);
  const ribs = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, span * 0.52), mats.gold);
    rib.position.set(x + Math.cos(a) * span * 0.26, spec.canopyBottomY + canH * 0.42, z + Math.sin(a) * span * 0.26);
    rib.lookAt(x + Math.cos(a) * span * 0.5, spec.canopyTopY - 0.05, z + Math.sin(a) * span * 0.5);
    rib.rotateX(Math.PI / 2);
    ribs.push(rib);
  }
  group.add(base, collar, pole, canopy, under, crown, lamp, ...ribs);
}

export function buildNabawiLandmarks(config, mats, details) {
  const group = new THREE.Group();
  const lm = landmarkMaterials();
  const hall = config.scene.hall;
  const cy = config.scene.courtyard;
  const roofY = hall.ceilingHeight;
  const roofMinX = hall.minX - 0.6, roofMaxX = hall.maxX + 0.6;
  const roofMinZ = hall.minZ - 0.6, roofMaxZ = cy.maxZ + 0.6;

  // Roof slab over the hall and the portico, plus a parapet.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(roofMaxX - roofMinX, 0.35, roofMaxZ - roofMinZ), lm.stoneShade);
  slab.position.set((roofMinX + roofMaxX) / 2, roofY + 0.17, (roofMinZ + roofMaxZ) / 2);
  slab.castShadow = true; slab.receiveShadow = true;
  group.add(slab);
  const parapetH = 0.85;
  const parapetMat = lm.stone;
  const px = (roofMaxX - roofMinX) / 2, pz = (roofMaxZ - roofMinZ) / 2;
  const cx0 = (roofMinX + roofMaxX) / 2, cz0 = (roofMinZ + roofMaxZ) / 2;
  [[cx0, roofMinZ, roofMaxX - roofMinX, 0.35], [cx0, roofMaxZ, roofMaxX - roofMinX, 0.35],
    [roofMinX, cz0, 0.35, roofMaxZ - roofMinZ], [roofMaxX, cz0, 0.35, roofMaxZ - roofMinZ]].forEach(([x, z, w, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, d), parapetMat);
    m.position.set(x, roofY + 0.35 + parapetH / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  });
  // Merlons along the courtyard-facing parapet.
  const merlons = [];
  for (let x = roofMinX + 0.5; x < roofMaxX; x += 1.35) {
    merlons.push({ p: [x, roofY + 0.35 + parapetH + 0.22, roofMaxZ], s: [0.62, 0.45, 0.34] });
    merlons.push({ p: [x, roofY + 0.35 + parapetH + 0.22, roofMinZ], s: [0.62, 0.45, 0.34] });
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), lm.stone, merlons, true, true));
  void px; void pz;

  // The Green Dome above the Rawdah, and the smaller domes along the roof.
  const rd = details?.sanctuaryDetails?.rawdahCarpet?.center || [10.4, -18.8];
  dome(group, lm, { x: rd[0], z: rd[1], y: roofY + 0.35, radius: 3.1, height: 5.2 });
  [[-8.6, -3], [0, -3], [8.6, -3], [-8.6, -11], [0, -11], [8.6, -11], [0, -19]].forEach(([x, z]) => {
    dome(group, lm, { x, z, y: roofY + 0.35, radius: 1.9, height: 3.0 });
  });

  // Minarets: the tall pair at the qibla end and four around the courtyard.
  minaret(group, lm, { x: roofMinX - 0.2, z: roofMinZ + 1.2, height: 27, base: 1.7 });
  minaret(group, lm, { x: roofMaxX + 0.2, z: roofMinZ + 1.2, height: 27, base: 1.7 });
  minaret(group, lm, { x: roofMinX - 0.2, z: roofMaxZ - 1.2, height: 22, base: 1.5 });
  minaret(group, lm, { x: roofMaxX + 0.2, z: roofMaxZ - 1.2, height: 22, base: 1.5 });
  minaret(group, lm, { x: roofMinX - 0.2, z: 12.5, height: 20, base: 1.35 });
  minaret(group, lm, { x: roofMaxX + 0.2, z: 12.5, height: 20, base: 1.35 });

  // The umbrella forest over the courtyard, keeping the central axis clear.
  const spec = details?.umbrellaSpec || { poleHeight: 5.65, poleRadius: 0.25, baseSize: 0.96, baseHeight: 1.05, canopySpan: 5.3, canopyBottomY: 5.2, canopyTopY: 6.25, lightY: 4.92 };
  const positions = [];
  [-13.6, -6.8, 6.8, 13.6].forEach((x) => { [9.6, 15.0, 20.2].forEach((z) => positions.push({ x, z })); });
  positions.forEach(({ x, z }) => umbrella(group, lm, x, z, spec));

  // Arched niches along the courtyard walls, so the facade has depth.
  const niches = [];
  for (let x = -14.2; x <= 14.2; x += 3.55) {
    if (Math.abs(x) < 4.2) continue;
    niches.push({ p: [x, 3.1, cy.maxZ + 0.62], r: [0, Math.PI, 0], s: [2.4, 3.0, 0.5] });
  }
  for (let z = cy.minZ + 1.6; z < cy.maxZ - 1; z += 3.4) {
    niches.push({ p: [cy.minX - 0.62, 3.1, z], r: [0, -Math.PI / 2, 0], s: [2.4, 3.0, 0.5] });
    niches.push({ p: [cy.maxX + 0.62, 3.1, z], r: [0, Math.PI / 2, 0], s: [2.4, 3.0, 0.5] });
  }
  // Marble dado and a gold band along the courtyard walls, so they are not flat planes.
  const dado = new THREE.MeshStandardMaterial({ color: '#e7ddc9', roughness: 0.42, metalness: 0.03, envMapIntensity: 1.1 });
  const bands = [];
  bands.push({ p: [0, 1.25, cy.maxZ + 0.63], s: [cy.maxX - cy.minX, 2.5, 0.06] });
  bands.push({ p: [cy.minX - 0.63, 1.25, (cy.minZ + cy.maxZ) / 2], s: [0.06, 2.5, cy.maxZ - cy.minZ] });
  bands.push({ p: [cy.maxX + 0.63, 1.25, (cy.minZ + cy.maxZ) / 2], s: [0.06, 2.5, cy.maxZ - cy.minZ] });
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), dado, bands, false, true));
  const goldBands = bands.map((b) => ({ p: [b.p[0], 2.54, b.p[2]], s: [b.s[0], 0.1, b.s[2] + 0.02] }));
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), lm.gold, goldBands, false, false));
  const nicheGeo = new THREE.BoxGeometry(1, 1, 1);
  const nicheInner = new THREE.MeshStandardMaterial({ color: '#3d5a49', roughness: 0.6, metalness: 0.05, envMapIntensity: 0.8 });
  group.add(makeInstanced(nicheGeo, nicheInner, niches, false, true));
  const nicheFrames = niches.map((n) => ({ p: [n.p[0], n.p[1], n.p[2] + 0.03], r: n.r, s: [n.s[0] + 0.34, n.s[1] + 0.34, n.s[2] * 0.5] }));
  group.add(makeInstanced(nicheGeo, lm.gold, nicheFrames, false, false));

  return { group, mats: lm, umbrellaPositions: positions };
}
