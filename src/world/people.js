// The congregation: everyone you meet inside the mosque, their gait, and the
// congregational prayer that runs through its rak'ahs in step.
import * as THREE from 'three';
import { createWorshipper } from './worshipper.js';
import { BONE_KEYS, BONE_COUNT, POSE_DROP, POSES, poseValues, poseWalkValues, poseIdleValues } from './humanMotion.js';

const GHUTRAS = ['white', 'shimagh', 'white', 'cream', 'shimagh', 'white'];
const THOBES = ['#f7f5ec', '#f3efe2', '#efeade', '#f6f3e8', '#ece7d9', '#f8f6ef'];
const SKINS = ['#d8b493', '#c9a17c', '#b98a63', '#e0c1a2', '#a97952'];
const smoothstep = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function makeVariant(i, kind = 'man') {
  if (kind === 'woman') {
    return { thobe: '#26262c', ghutra: 'white', beard: false, skin: SKINS[i % SKINS.length], scarf: true };
  }
  if (kind === 'imam') {
    return { thobe: '#f6f2e6', ghutra: 'white', turban: true, bisht: true, bishtColor: '#22202b', skin: SKINS[0], beardColor: '#3a2c22' };
  }
  if (kind === 'scholar') {
    return { thobe: THOBES[i % THOBES.length], turban: true, skin: SKINS[i % SKINS.length] };
  }
  return { thobe: THOBES[i % THOBES.length], ghutra: GHUTRAS[i % GHUTRAS.length], skin: SKINS[i % SKINS.length] };
}

class Person {
  constructor({ variant, position, rotationY = 0, posture = 'idle', kind = 'man', seed = Math.random() * 10 }) {
    const w = createWorshipper(variant);
    this.rig = w;
    this.bones = w.bones;
    this.group = new THREE.Group();
    this.group.add(w.group);
    this.group.position.set(position[0], position[1] || 0, position[2]);
    this.group.rotation.y = rotationY;
    this.baseY = position[1] || 0;
    this.seed = seed;
    this.kind = kind;
    this.cur = new Float32Array(BONE_COUNT * 3);
    this.from = new Float32Array(BONE_COUNT * 3);
    this.tmp = new Float32Array(BONE_COUNT * 3);
    this.blend = 1;
    this.blendDur = 0.6;
    this.drop = 0;
    this.fromDrop = 0;
    this.state = posture;
    this.prayPose = 'qiyam';
    this.walkPhase = seed;
    this.path = null;
    this.pathIdx = 0;
    this.speed = 0.85 + (seed % 1) * 0.2;
    this.pause = 0;
    this.faceYaw = rotationY;
    this.applyInitial();
  }

  applyInitial() {
    const tgt = this.targetFor(0);
    this.cur.set(tgt.values);
    this.drop = tgt.drop;
    this.write();
  }

  targetFor(t) {
    if (this.state === 'walk') {
      poseWalkValues(this.walkPhase, 1, this.tmp);
      return { values: this.tmp, drop: 0 };
    }
    if (this.state === 'pray') {
      return { values: poseValues(this.prayPose), drop: POSE_DROP[this.prayPose] || 0 };
    }
    if (this.state === 'read') return { values: POSES.reading, drop: POSE_DROP.reading };
    poseIdleValues(t, this.seed, this.tmp);
    return { values: this.tmp, drop: 0 };
  }

  setState(state, { pose = null, dur = 0.55 } = {}) {
    if (state === this.state && (!pose || pose === this.prayPose)) return;
    this.from.set(this.cur);
    this.fromDrop = this.drop;
    this.state = state;
    if (pose) this.prayPose = pose;
    this.blend = 0;
    this.blendDur = dur;
  }

  setWalkPath(points) {
    this.path = points;
    this.pathIdx = 0;
    this.setState('walk', { dur: 0.5 });
  }

  write() {
    const b = this.bones;
    for (let i = 0; i < BONE_COUNT; i++) {
      const bone = b[BONE_KEYS[i]];
      bone.rotation.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]);
    }
    this.group.position.y = this.baseY - this.drop;
  }

  update(dt, t) {
    if (this.state === 'walk' && this.path) {
      const p = this.path[this.pathIdx];
      const dx = p[0] - this.group.position.x;
      const dz = p[1] - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        this.pathIdx = (this.pathIdx + 1) % this.path.length;
      } else {
        const nx = dx / dist, nz = dz / dist;
        const step = Math.min(dist, this.speed * dt);
        this.group.position.x += nx * step;
        this.group.position.z += nz * step;
        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - this.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.group.rotation.y += diff * Math.min(1, dt * 3.2);
        // lock the gait to the ground: one full cycle covers about 1.15 m, so the
        // feet stop sliding when the walker speeds up or slows down
        this.walkPhase += (step / 1.15) * Math.PI * 2;
      }
    }
    const target = this.targetFor(t);
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / Math.max(0.05, this.blendDur));
      const k = smoothstep(this.blend);
      for (let i = 0; i < this.cur.length; i++) this.cur[i] = lerp(this.from[i], target.values[i], k);
      this.drop = lerp(this.fromDrop, target.drop, k);
    } else {
      this.cur.set(target.values);
      this.drop = target.drop;
    }
    this.write();
  }
}

// --- the congregation -------------------------------------------------------
const SEQUENCE = [
  ['qiyam', 8], ['ruku', 3.6], ['qiyam', 4.4], ['sujud', 5], ['jalsa', 2.6], ['sujud', 5], ['jalsa', 4],
  ['qiyam', 7], ['ruku', 3.2], ['qiyam', 4], ['sujud', 4.6], ['jalsa', 2.4], ['sujud', 4.6], ['jalsa', 3.4],
  ['qiyam', 4.5], ['jalsa', 9],
];
const PHASE_LABEL = { qiyam: 'قيام', ruku: 'ركوع', sujud: 'سجود', jalsa: 'تشهد' };

class Congregation {
  constructor() {
    this.group = new THREE.Group();
    this.people = [];
    this.rows = [];
    this.imam = null;
    this.time = 0;
    this.clock = 0;
    this.prayer = { active: false, index: 0, elapsed: 0, phase: 'idle' };
  }

  spawn(opts) {
    const p = new Person(opts);
    this.group.add(p.group);
    this.people.push(p);
    return p;
  }

  addRows(rows) { this.rows.push(...rows); }

  buildCrowd(config, details) {
    const hall = config.scene.hall;
    let i = 0;
    // Two ordered rows of worshippers facing the qibla wall, behind the imam.
    const rowZ = [-18.3, -16.9];
    rowZ.forEach((z, ri) => {
      for (let x = -6.6; x <= 6.6; x += 1.1) {
        const jitter = (Math.sin(x * 3.1 + ri) * 0.06);
        const person = this.spawn({
          variant: makeVariant(i, i % 9 === 0 ? 'scholar' : 'man'),
          position: [x + jitter, 0, z],
          rotationY: Math.PI,
          posture: 'idle',
          seed: i * 1.7,
        });
        this.rows.push(person);
        i++;
      }
    });
    // The imam in front of the mihrab.
    this.imam = this.spawn({
      variant: makeVariant(0, 'imam'),
      position: [-1.1, 0, -21.3],
      rotationY: Math.PI,
      posture: 'idle',
      seed: 3.3,
    });
    // People walking the aisles, the way worshippers move between the columns.
    const paths = [
      [[-12.8, -10], [-12.8, 3.2], [-8.4, 3.2], [-8.4, -10]],
      [[12.8, 2.6], [12.8, -16], [8.2, -16], [8.2, 2.6]],
      [[-2.6, 3.4], [-2.6, -9.5], [2.6, -9.5], [2.6, 3.4]],
      [[7.4, 9.2], [-7.4, 9.2], [-7.4, 13.4], [7.4, 13.4]],
      [[-13.6, 16.8], [13.6, 16.8], [13.6, 19.4], [-13.6, 19.4]],
      [[-15.0, -3.4], [-15.0, -18.6]],
    ];
    paths.forEach((path, k) => {
      const p = this.spawn({
        variant: makeVariant(k + 11, k === 1 ? 'scholar' : 'man'),
        position: [path[0][0], 0, path[0][1]],
        rotationY: 0,
        posture: 'walk',
        seed: 4 + k * 2.3,
      });
      p.setWalkPath(path);
    });
    // Readers sitting in the portico with a mushaf.
    const readers = [[-13.2, -5.4], [-13.2, -8.2], [13.2, -6.6], [-13.2, 1.4], [13.2, -16.4]];
    readers.forEach((pos, k) => {
      this.spawn({
        variant: makeVariant(k + 21, k === 2 ? 'scholar' : 'man'),
        position: [pos[0], 0, pos[1]],
        rotationY: pos[0] < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        posture: 'read',
        seed: 7 + k * 1.3,
      });
    });
    void hall; void details;
  }

  startPrayer() {
    if (this.prayer.active) return;
    this.prayer.active = true;
    this.prayer.index = 0;
    this.prayer.elapsed = 0;
    this.prayer.phase = 'qiyam';
    const enter = (p, delay) => setTimeout(() => {
      if (!this.prayer.active) return;
      p.setState('pray', { pose: 'qiyam', dur: 0.9 });
    }, delay);
    this.rows.forEach((p, i) => enter(p, 60 + (i % 11) * 22));
    if (this.imam) enter(this.imam, 0);
    this.people.forEach((p) => { if (p.state === 'walk') p.setState('idle', { dur: 1.2 }); });
  }

  stopPrayer() {
    if (!this.prayer.active) return;
    this.prayer.active = false;
    this.prayer.phase = 'idle';
    this.rows.forEach((p) => p.setState('idle', { dur: 1.1 }));
    if (this.imam) this.imam.setState('idle', { dur: 1.1 });
  }

  get phase() { return this.prayer.active ? this.prayer.phase : 'idle'; }
  get phaseLabel() { return this.prayer.active ? PHASE_LABEL[this.prayer.phase] || '' : ''; }

  update(dt) {
    this.clock += dt;
    if (this.prayer.active) {
      this.prayer.elapsed += dt;
      const [pose, dur] = SEQUENCE[this.prayer.index] || ['jalsa', 6];
      if (this.prayer.elapsed >= dur) {
        this.prayer.elapsed = 0;
        this.prayer.index++;
        if (this.prayer.index >= SEQUENCE.length) { this.stopPrayer(); }
        else {
          const next = SEQUENCE[this.prayer.index][0];
          this.prayer.phase = next;
          this.rows.forEach((p) => p.setState('pray', { pose: next, dur: 0.75 }));
          if (this.imam) this.imam.setState('pray', { pose: next, dur: 0.6 });
        }
      } else if (this.prayer.phase !== pose) this.prayer.phase = pose;
    }
    for (let i = 0; i < this.people.length; i++) this.people[i].update(dt, this.clock);
  }
}

export const congregation = new Congregation();
