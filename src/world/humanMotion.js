// Poses for the code-built worshipper, as plain numbers so they can be blended.
// Every bone rests with identity rotation and a 'YXZ' order: y turns a limb
// around the vertical axis, x swings it forward and back.
export const BONE_KEYS = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL',
  'armR', 'foreR', 'handR', 'thighL', 'calfL', 'footL', 'thighR', 'calfR', 'footR'];
export const BONE_COUNT = BONE_KEYS.length;
const I = {};
BONE_KEYS.forEach((k, i) => { I[k] = i; });

const make = (map) => {
  const a = new Float32Array(BONE_COUNT * 3);
  for (const key in map) {
    const i = I[key] * 3;
    const v = map[key];
    a[i] = v[0] || 0; a[i + 1] = v[1] || 0; a[i + 2] = v[2] || 0;
  }
  return a;
};

export const POSE_DROP = { stand: 0, qiyam: 0, ruku: 0, sujud: 0.47, jalsa: 0.45, reading: 0.48 };

export const POSES = {
  stand: make({
    spine: [0.01], armL: [0.02, 0, -0.1], foreL: [-0.18], armR: [0.02, 0, 0.1], foreR: [-0.18],
  }),
  // Standing in prayer with the hands folded below the chest.
  qiyam: make({
    spine: [0.02], chest: [0.02], neck: [-0.02],
    armL: [-0.05, -0.18, -0.14], foreL: [-1.45, -0.55], handL: [-0.1],
    armR: [-0.05, 0.1, 0.14], foreR: [-1.5, 0.5], handR: [-0.1],
    thighL: [0.02], calfL: [0.02], footL: [-0.02], thighR: [0.02], calfR: [0.02], footR: [-0.02],
  }),
  // Bowing, back level, hands on the knees.
  ruku: make({
    hips: [0.12], spine: [0.5], chest: [0.32], neck: [-0.35], head: [-0.15],
    armL: [0.55, 0.12, -0.2], foreL: [-0.35], armR: [0.55, -0.12, 0.2], foreR: [-0.35],
    thighL: [0.05], calfL: [0.02], footL: [-0.02], thighR: [0.05], calfR: [0.02], footR: [-0.02],
  }),
  // Prostration: knees folded, forehead and hands on the floor.
  sujud: make({
    hips: [-0.28], spine: [1.02], chest: [0.42], neck: [-0.22], head: [-0.12],
    armL: [-0.55, -0.2, -0.28], foreL: [-0.75], handL: [-0.6],
    armR: [-0.55, 0.2, 0.28], foreR: [-0.75], handR: [-0.6],
    thighL: [-1.45], calfL: [1.5], footL: [-0.6], thighR: [-1.45], calfR: [1.5], footR: [-0.6],
  }),
  // Sitting back on the heels between prostrations.
  jalsa: make({
    hips: [-0.04], spine: [0.04], chest: [0.02],
    armL: [0.12, -0.1, -0.16], foreL: [-0.6], armR: [0.12, 0.1, 0.16], foreR: [-0.6],
    thighL: [-1.5], calfL: [2.0], footL: [-0.5], thighR: [-1.5], calfR: [2.0], footR: [-0.5],
  }),
  // Cross-legged with a mushaf open in both hands.
  reading: make({
    hips: [-0.06], spine: [0.1], chest: [0.06], neck: [-0.28], head: [-0.1],
    armL: [-0.35, -0.42, -0.25], foreL: [-1.15, -0.35], handL: [-0.2],
    armR: [-0.35, 0.42, 0.25], foreR: [-1.15, 0.35], handR: [-0.2],
    thighL: [-1.45, 0.35], calfL: [1.7], footL: [-0.4], thighR: [-1.45, -0.35], calfR: [1.7], footR: [-0.4],
  }),
};

export function poseValues(name) {
  return POSES[name] || POSES.stand;
}

// Walking: stride, knee lift, arm swing against the legs, and a counter
// rotation through the spine so the whole body moves, not just the legs.
export function poseWalkValues(phase, speed = 1, out = new Float32Array(BONE_COUNT * 3)) {
  out.fill(0);
  const s = Math.sin(phase);
  const stride = 0.42 * speed;
  const swing = Math.sin(phase) * stride;
  const swingR = Math.sin(phase + Math.PI) * stride;
  const setB = (key, x, y, z) => { const i = I[key] * 3; out[i] = x || 0; out[i + 1] = y || 0; out[i + 2] = z || 0; };
  setB('hips', 0.04, s * 0.09, s * 0.02);
  setB('spine', 0.05 + s * 0.02, -s * 0.06, 0);
  setB('chest', 0.02, -s * 0.04, 0);
  setB('neck', -0.06, 0, 0);
  setB('head', 0, s * 0.04, 0);
  setB('thighL', -swing, 0, 0.03);
  setB('thighR', -swingR, 0, -0.03);
  setB('calfL', Math.max(0, Math.sin(phase + 1.1)) * 0.7 * speed, 0, 0);
  setB('calfR', Math.max(0, Math.sin(phase + Math.PI + 1.1)) * 0.7 * speed, 0, 0);
  setB('footL', 0.2 - Math.max(0, Math.sin(phase + 1.1)) * 0.35, 0, 0);
  setB('footR', 0.2 - Math.max(0, Math.sin(phase + Math.PI + 1.1)) * 0.35, 0, 0);
  setB('armL', swing * 0.75, 0, -0.1);
  setB('armR', -swing * 0.75, 0, 0.1);
  setB('foreL', -0.25 - Math.max(0, swing) * 0.4, 0, 0);
  setB('foreR', -0.25 - Math.max(0, -swing) * 0.4, 0, 0);
  setB('handL', -0.1, 0, 0);
  setB('handR', -0.1, 0, 0);
  return out;
}

// Standing still but alive: weight shifts, slow breathing, an occasional glance.
export function poseIdleValues(t, seed = 0, out = new Float32Array(BONE_COUNT * 3)) {
  out.fill(0);
  const breathe = Math.sin(t * 1.4 + seed) * 0.012;
  const shift = Math.sin(t * 0.42 + seed * 1.7) * 0.035;
  const setB = (key, x, y, z) => { const i = I[key] * 3; out[i] = x || 0; out[i + 1] = y || 0; out[i + 2] = z || 0; };
  setB('hips', 0.01 + breathe * 0.3, shift * 0.4, shift * 0.3);
  setB('spine', 0.02 - breathe * 0.4, -shift * 0.3, 0);
  setB('chest', 0.01 + breathe * 0.5, -shift * 0.2, 0);
  setB('neck', -0.02, 0, 0);
  setB('head', Math.sin(t * 0.31 + seed) * 0.03, Math.sin(t * 0.23 + seed * 2.1) * 0.22, 0);
  setB('armL', 0.02, 0, -0.1 - shift * 0.15);
  setB('foreL', -0.2 + breathe, 0, 0);
  setB('armR', 0.02, 0, 0.1 + shift * 0.15);
  setB('foreR', -0.2 + breathe, 0, 0);
  setB('thighL', 0.02, 0, 0); setB('calfL', 0.02, 0, 0); setB('footL', -0.02, 0, 0);
  setB('thighR', 0.02, 0, 0); setB('calfR', 0.02, 0, 0); setB('footR', -0.02, 0, 0);
  return out;
}
