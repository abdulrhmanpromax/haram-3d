// A worshipper built in code: proper Saudi dress (thobe, ghutra/shimagh with an
// agal, a scholar's turban and bisht) on a small skeleton that can actually
// stand, walk, bow, prostrate and sit. The shipped GLB rigs could not: their
// robe is bound to the pelvis, so they turn into a barrel when they kneel.
import * as THREE from 'three';

const SKIN_TONES = ['#d8b493', '#c9a17c', '#b98a63', '#e0c1a2', '#a97952'];

function bone(name, x, y, z, parent) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  if (parent) parent.add(b);
  return b;
}

export function createSkeleton() {
  const root = bone('root', 0, 0, 0, null);
  const hips = bone('hips', 0, 0.95, 0, root);
  const spine = bone('spine', 0, 0.18, 0, hips);
  const chest = bone('chest', 0, 0.24, 0, spine);
  const neck = bone('neck', 0, 0.12, 0, chest);
  const head = bone('head', 0, 0.1, 0, neck);
  const armL = bone('upperarm_l', 0.185, 0.1, 0, chest);
  const foreL = bone('forearm_l', 0, -0.27, 0, armL);
  const handL = bone('hand_l', 0, -0.25, 0, foreL);
  const armR = bone('upperarm_r', -0.185, 0.1, 0, chest);
  const foreR = bone('forearm_r', 0, -0.27, 0, armR);
  const handR = bone('hand_r', 0, -0.25, 0, foreR);
  const thighL = bone('thigh_l', 0.085, -0.02, 0, hips);
  const calfL = bone('calf_l', 0, -0.45, 0, thighL);
  const footL = bone('foot_l', 0, -0.43, 0, calfL);
  const thighR = bone('thigh_r', -0.085, -0.02, 0, hips);
  const calfR = bone('calf_r', 0, -0.45, 0, thighR);
  const footR = bone('foot_r', 0, -0.43, 0, calfR);
  const bones = [root, hips, spine, chest, neck, head, armL, foreL, handL, armR, foreR, handR,
    thighL, calfL, footL, thighR, calfR, footR];
  const index = {};
  bones.forEach((b, i) => { index[b.name] = i; });
  return { bones, index, root, hips, spine, chest, neck, head, armL, foreL, handL, armR, foreR, handR,
    thighL, calfL, footL, thighR, calfR, footR };
}

// --- geometry accumulation --------------------------------------------------
class Builder {
  constructor(index) {
    this.index = index;
    this.pos = []; this.nor = []; this.col = []; this.si = []; this.sw = []; this.idx = [];
  }

  add(geo, color, weight, matrix) {
    const c = new THREE.Color(color);
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const base = this.pos.length / 3;
    const v = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(matrix || new THREE.Matrix4());
    const weights = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (matrix) v.applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      if (n) {
        const nn = new THREE.Vector3().fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        this.nor.push(nn.x, nn.y, nn.z);
      } else this.nor.push(0, 1, 0);
      this.col.push(c.r, c.g, c.b);
      weights.length = 0;
      weight(v.x, v.y, v.z, weights);
      // keep the four heaviest influences and renormalise, so no vertex is ever
      // left with a partial weight set (which collapses it to the origin)
      const pairs = [];
      for (let k = 0; k < weights.length; k += 2) if (weights[k + 1] > 0) pairs.push([weights[k], weights[k + 1]]);
      pairs.sort((p1, p2) => p2[1] - p1[1]);
      if (pairs.length > 4) pairs.length = 4;
      let total = 0;
      for (const pr of pairs) total += pr[1];
      if (!pairs.length || total <= 0) { pairs.length = 0; pairs.push([0, 1]); total = 1; }
      for (let k = 0; k < 4; k++) {
        this.si.push(k < pairs.length ? pairs[k][0] : 0);
        this.sw.push(k < pairs.length ? pairs[k][1] / total : 0);
      }
    }
    const ix = geo.index;
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => clamp01((v - a) / (b - a));
const mix = (a, b, t) => a * (1 - t) + b * (1 - 1) * 0 + b * t; // eslint-disable-line

function robeWeights(ix, y, x) {
  const legT = smooth(0.95, 0.72, y);            // how much the legs own the cloth
  const side = clamp01(0.5 + x / 0.14);          // 1 = left leg, 0 = right leg
  const shin = smooth(0.52, 0.18, y);
  if (legT < 0.02) {
    const chestT = smooth(1.05, 1.3, y);
    const spineT = 1 - chestT;
    return [ix.hips, spineT * 0.7, ix.spine, spineT * 0.3 + chestT * 0.8, ix.chest, chestT * 0.2];
  }
  const hip = 1 - legT;
  return [ix.hips, hip, ix.thigh_l, legT * side * (1 - shin), ix.thigh_r, legT * (1 - side) * (1 - shin),
    ix.calf_l, legT * side * shin, ix.calf_r, legT * (1 - side) * shin];
}

function part(geo, color, weight, matrix, b) { b.add(geo, color, weight, matrix); }

// Cloth colour of the ghutra: plain white, or the red-and-white shimagh check.
function ghutraColor(kind, u, v) {
  if (kind === 'shimagh') {
    const check = (Math.floor(u * 9) + Math.floor(v * 9)) % 2 === 0;
    return check ? '#efe6dc' : '#c0453c';
  }
  return kind === 'cream' ? '#efe7d6' : '#f8f6f0';
}

export function buildWorshipperGeometry(ix, variant = {}) {
  const b = new Builder(ix);
  const thobe = variant.thobe || '#f7f5ec';
  const skin = variant.skin || SKIN_TONES[0];
  const headW = () => [ix.head, 1];
  const armL = () => [ix.upperarm_l, 1];
  const foreL = () => [ix.forearm_l, 1];
  const handLw = () => [ix.hand_l, 1];
  const armR = () => [ix.upperarm_r, 1];
  const foreR = () => [ix.forearm_r, 1];
  const handRw = () => [ix.hand_r, 1];

  // Thobe: a flared lathe from the hem to the shoulders.
  const profile = [
    [0.243, 0.09], [0.238, 0.18], [0.222, 0.42], [0.207, 0.68], [0.196, 0.9],
    [0.192, 1.04], [0.2, 1.16], [0.208, 1.28], [0.211, 1.39], [0.178, 1.45], [0.095, 1.49],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const robe = new THREE.LatheGeometry(profile, 26);
  robe.scale(1, 1, 0.82);
  const robeWeight = (x, y, z, out) => { const w = robeWeights(ix, y, x); out.push(...w); };
  b.add(robe, thobe, robeWeight);

  // Shoulder yoke so the robe reads as a garment and not a cone.
  const yoke = new THREE.SphereGeometry(0.232, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  yoke.scale(1.02, 0.44, 0.76);
  b.add(yoke, thobe, (x, y, z, out) => { out.push(ix.chest, 1); }, new THREE.Matrix4().makeTranslation(0, 1.38, 0));

  // Collar and neck
  b.add(new THREE.TorusGeometry(0.072, 0.016, 6, 18), thobe, (x, y, z, out) => out.push(ix.chest, 1),
    new THREE.Matrix4().makeTranslation(0, 1.478, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  b.add(new THREE.CylinderGeometry(0.05, 0.062, 0.11, 12), skin, headW,
    new THREE.Matrix4().makeTranslation(0, 1.47, 0));

  // Head: skull, face, beard, eyes
  const skull = new THREE.SphereGeometry(0.112, 18, 14);
  skull.scale(0.92, 1.12, 1.0);
  b.add(skull, skin, headW, new THREE.Matrix4().makeTranslation(0, 1.59, 0.004));
  const jaw = new THREE.SphereGeometry(0.082, 14, 10);
  jaw.scale(0.9, 0.85, 0.95);
  b.add(jaw, skin, headW, new THREE.Matrix4().makeTranslation(0, 1.535, 0.012));
  if (variant.beard !== false) {
    const beard = new THREE.SphereGeometry(0.079, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
    beard.scale(0.92, 1.15, 0.8);
    b.add(beard, variant.beardColor || '#3b2a20', headW,
      new THREE.Matrix4().makeTranslation(0, 1.535, 0.03));
  }
  const nose = new THREE.ConeGeometry(0.017, 0.035, 8);
  b.add(nose, skin, headW, new THREE.Matrix4().makeTranslation(0, 1.585, 0.093).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  [-1, 1].forEach((s) => {
    b.add(new THREE.SphereGeometry(0.011, 8, 6), '#2a2320', headW,
      new THREE.Matrix4().makeTranslation(s * 0.033, 1.6, 0.083));
  });

  // Ghutra: cloth over the skull, a drape down the back and the agal cord.
  const cloth = variant.turban ? 'cream' : (variant.ghutra || 'white');
  if (variant.turban) {
    const dome = new THREE.SphereGeometry(0.108, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    b.add(dome, '#f3ecdd', headW, new THREE.Matrix4().makeTranslation(0, 1.6, 0));
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.TorusGeometry(0.104 - i * 0.004, 0.019, 8, 22);
      b.add(ring, '#efe6d2', headW,
        new THREE.Matrix4().makeTranslation(0, 1.585 - i * 0.019, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
    }
  } else {
    const cap = new THREE.SphereGeometry(0.124, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const pos = cap.attributes.position;
    const col = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const c = new THREE.Color(ghutraColor(cloth, 0.5 + Math.atan2(x, z) / (Math.PI * 2), 0.5 - y / 0.25));
      col.push(c.r, c.g, c.b);
    }
    cap.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    b.add(cap, ghutraColor(cloth, 0.2, 0.2), headW, new THREE.Matrix4().makeTranslation(0, 1.578, 0));
    // the drape: two side panels and a back panel falling to the shoulders
    const drape = new THREE.CylinderGeometry(0.122, 0.168, 0.28, 18, 1, true, Math.PI * 0.74, Math.PI * 1.52);
    drape.scale(1, 1, 1.02);
    b.add(drape, ghutraColor(cloth, 0.1, 0.1), headW, new THREE.Matrix4().makeTranslation(0, 1.485, -0.005));
    const agal = new THREE.TorusGeometry(0.119, 0.016, 8, 24);
    b.add(agal, '#1b1a19', headW,
      new THREE.Matrix4().makeTranslation(0, 1.618, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  }

  // Arms: sleeve upper, sleeve lower, hand.
  const arm = (sx, upper, fore, hand, sign) => {
    const shoulder = new THREE.SphereGeometry(0.076, 12, 10);
    b.add(shoulder, thobe, (x, y, z, out) => out.push(...upper()), new THREE.Matrix4().makeTranslation(sx * 0.208, 1.435, 0));
    const up = new THREE.CylinderGeometry(0.062, 0.053, 0.28, 12);
    b.add(up, thobe, (x, y, z, out) => out.push(...upper()),
      new THREE.Matrix4().makeTranslation(sx * 0.208, 1.29, 0));
    const lo = new THREE.CylinderGeometry(0.054, 0.044, 0.26, 12);
    b.add(lo, thobe, (x, y, z, out) => out.push(...fore()),
      new THREE.Matrix4().makeTranslation(sx * 0.208, 1.03, 0));
    const el = new THREE.SphereGeometry(0.056, 12, 8);
    b.add(el, thobe, (x, y, z, out) => out.push(...fore()), new THREE.Matrix4().makeTranslation(sx * 0.208, 1.16, 0));
    const hd = new THREE.SphereGeometry(0.043, 12, 10);
    hd.scale(0.8, 1.2, 0.9);
    b.add(hd, skin, (x, y, z, out) => out.push(...hand()), new THREE.Matrix4().makeTranslation(sx * 0.208, 0.9, 0.01));
    void sign;
  };
  arm(1, armL, foreL, handLw, 1);
  arm(-1, armR, foreR, handRw, -1);

  // Legs and sandals, mostly hidden by the thobe but they drive the walk.
  [[1, ix.thigh_l, ix.calf_l, ix.foot_l], [-1, ix.thigh_r, ix.calf_r, ix.foot_r]].forEach(([s, th, ca, fo]) => {
    b.add(new THREE.CylinderGeometry(0.082, 0.06, 0.44, 10), '#eae5da', (x, y, z, out) => out.push(th, 1),
      new THREE.Matrix4().makeTranslation(s * 0.085, 0.72, 0));
    b.add(new THREE.CylinderGeometry(0.058, 0.045, 0.42, 10), '#eae5da', (x, y, z, out) => out.push(ca, 1),
      new THREE.Matrix4().makeTranslation(s * 0.085, 0.27, 0));
    const foot = new THREE.BoxGeometry(0.085, 0.05, 0.21);
    b.add(foot, '#8d6a4a', (x, y, z, out) => out.push(fo, 1),
      new THREE.Matrix4().makeTranslation(s * 0.085, 0.03, 0.04));
  });

  // A scholar's bisht over the thobe.
  if (variant.bisht) {
    const bishtProfile = [[0.32, 0.05], [0.30, 0.4], [0.27, 0.85], [0.25, 1.2], [0.235, 1.42], [0.2, 1.47]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    const bisht = new THREE.LatheGeometry(bishtProfile, 24, Math.PI * 0.18, Math.PI * 1.64);
    bisht.scale(1, 1, 0.9);
    b.add(bisht, variant.bishtColor || '#211f28', robeWeight);
    const trim = new THREE.TorusGeometry(0.235, 0.012, 6, 26, Math.PI * 1.64);
    b.add(trim, '#c9a24a', (x, y, z, out) => out.push(ix.chest, 1),
      new THREE.Matrix4().makeTranslation(0, 1.42, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.18)));
  }

  return b.geometry();
}

export function createWorshipper(variant = {}) {
  const ix = createSkeleton();
  const geometry = buildWorshipperGeometry(ix.index, variant);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.55 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.add(ix.root);
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(ix.bones);
  mesh.bind(skeleton);
  const group = new THREE.Group();
  group.add(mesh);
  return { group, mesh, bones: ix, skeleton };
}
