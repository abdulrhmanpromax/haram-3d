import * as THREE from 'three';

const texCache = new Map();
const matCache = new WeakMap();
const fallbackKey = {};
let materialsRef = null;

function prepTex(tex, aniso, [rx, ry], isColor = true) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = aniso;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTex(key, size, aniso, repeat, isColor, draw) {
  const id = `${key}:${aniso}`;
  if (texCache.has(id)) return texCache.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = prepTex(new THREE.CanvasTexture(c), aniso, repeat, isColor);
  texCache.set(id, tex);
  return tex;
}

function loadOptionalTex(url, aniso, repeat, isColor) {
  const id = `url:${url}:${aniso}:${repeat.join('x')}`;
  if (texCache.has(id)) return texCache.get(id);
  const task = fetch(url).then(async (res) => {
    if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) return null;
    const objUrl = URL.createObjectURL(await res.blob());
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(objUrl); resolve(prepTex(new THREE.Texture(img), aniso, repeat, isColor)); };
      img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(null); };
      img.src = objUrl;
    });
  }).catch(() => null);
  texCache.set(id, task);
  return task;
}

function drawGrid(ctx, s, n, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w;
  for (let i = 0; i <= n; i++) {
    const p = (i * s) / n;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
  }
}

function drawTiles(ctx, s, n, colorFn) {
  const step = s / n;
  for (let gx = 0; gx < n; gx++) for (let gy = 0; gy < n; gy++) {
    ctx.fillStyle = colorFn(gx, gy); ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
  }
}

function drawVeins(ctx, s, count, color, alpha, width) {
  ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    ctx.lineWidth = width * (0.5 + ((i * 37) % 10) * 0.1);
    let x = (i * 193) % s, y = (i * 97) % s;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += Math.sin(i * 1.7 + k) * (s * 0.18) + s * 0.08;
      y += Math.cos(i * 1.3 + k * 0.9) * (s * 0.16);
      ctx.quadraticCurveTo(x - 18, y + 14, x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function buildSahnMarble(aniso) {
  const rep = [12, 12];
  const map = makeCanvasTex('sahn_albedo', 512, aniso, rep, true, (ctx, s) => {
    ctx.fillStyle = '#efe8d8'; ctx.fillRect(0, 0, s, s);
    drawTiles(ctx, s, 4, (gx, gy) => { const v = 239 + ((gx * 7 + gy * 13) % 9); return `rgb(${v},${v - 4},${v - 11})`; });
    drawVeins(ctx, s, 18, '#cfc7b9', 0.24, 1.4); drawVeins(ctx, s, 10, '#ffffff', 0.35, 1.0); drawGrid(ctx, s, 4, '#cbc3b4', 2.2);
  });
  const roughnessMap = makeCanvasTex('sahn_rough', 512, aniso, rep, false, (ctx, s) => {
    ctx.fillStyle = 'rgb(44,44,44)'; ctx.fillRect(0, 0, s, s);
    drawTiles(ctx, s, 4, (gx, gy) => { const v = 34 + ((gx * 11 + gy * 17) % 24); return `rgb(${v},${v},${v})`; });
    drawVeins(ctx, s, 16, 'rgb(76,76,76)', 0.45, 2.2); drawGrid(ctx, s, 4, 'rgb(218,218,218)', 3);
  });
  const bumpMap = makeCanvasTex('sahn_bump', 512, aniso, rep, false, (ctx, s) => {
    ctx.fillStyle = 'rgb(235,235,235)'; ctx.fillRect(0, 0, s, s); drawGrid(ctx, s, 4, 'rgb(52,52,52)', 3);
  });
  const mat = new THREE.MeshPhysicalMaterial({
    map, roughnessMap, bumpMap, bumpScale: 0.014, roughness: 1, metalness: 0.04, clearcoat: 0.24, clearcoatRoughness: 0.16, envMapIntensity: 1.35,
  });
  Promise.all([
    loadOptionalTex('./textures/marble.png', aniso, rep, true),
    loadOptionalTex('./textures/marble_color.jpg', aniso, rep, true),
    loadOptionalTex('./textures/marble_roughness.jpg', aniso, rep, false),
    loadOptionalTex('./textures/marble_normal.jpg', aniso, rep, false),
  ]).then(([png, col, rough, norm]) => {
    if (png || col) mat.map = png || col;
    if (rough) mat.roughnessMap = rough;
    if (norm) { mat.normalMap = norm; mat.bumpMap = null; }
    if (png || col || rough || norm) mat.needsUpdate = true;
  });
  return mat;
}

function buildHaramCarpet(aniso, rep = [16, 24], tint = '#ffffff', pal = {}, tag = 'haram') {
  const field = pal.field || '#8d2a22';
  const fieldAlt = pal.fieldAlt || '#7a221b';
  const edge = pal.edge || '#efe3c4';
  const line = pal.line || '#2f6b45';
  const orn = pal.orn || '#e6cf9a';
  const map = makeCanvasTex(`carpet_albedo_${tag}`, 512, aniso, rep, true, (ctx, s) => {
    // one prayer rug per tile: deep red field, cream + green borders, a mihrab head and a medallion
    ctx.fillStyle = field; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = fieldAlt;
    for (let y = 0; y < s; y += 4) { ctx.fillRect(0, y, s, 2); }
    ctx.fillStyle = edge; ctx.fillRect(0, 0, s, 12); ctx.fillRect(0, s - 12, s, 12);
    ctx.fillStyle = line; ctx.fillRect(0, 12, s, 6); ctx.fillRect(0, s - 18, s, 6);
    ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.strokeRect(26, 26, s - 52, s - 52);
    ctx.strokeStyle = orn; ctx.lineWidth = 2; ctx.strokeRect(37, 37, s - 74, s - 74);
    ctx.fillStyle = orn;
    [[46, 46], [s - 46, 46], [46, s - 46], [s - 46, s - 46]].forEach(([cx, cy]) => {
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    });
    ctx.beginPath();
    ctx.moveTo(96, 96); ctx.lineTo(96, 152);
    ctx.quadraticCurveTo(256, 40, 416, 152);
    ctx.lineTo(416, 96);
    ctx.strokeStyle = edge; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = 'rgba(22,54,36,0.28)'; ctx.fill();
    const mx = s / 2, my = s * 0.62;
    ctx.strokeStyle = orn; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(mx, my, s * 0.19, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, s * 0.11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(232,207,148,0.45)';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? s * 0.05 : s * 0.1;
      const px = mx + Math.cos(a) * r, py = my + Math.sin(a) * r;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  });
  const bumpMap = makeCanvasTex('carpet_bump', 256, aniso, [24, 24], false, (ctx, s) => {
    for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) { const v = 108 + ((x * 29 + y * 53) % 42); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, 2, 2); }
  });
  const mat = new THREE.MeshStandardMaterial({ color: tint, map, bumpMap, bumpScale: 0.012, roughness: 0.94, metalness: 0, envMapIntensity: 0.3 });
  return mat;
}

function buildWallTreatment(aniso) {
  // Nabawi interior wall, bottom to top: marble field with tiled panels, a row of
  // gold calligraphy cartouches, then the wide teal Quran band under the arches.
  const map = makeCanvasTex('wall_treatment', 512, aniso, [3, 1], true, (ctx, s) => {
    ctx.fillStyle = '#efe8d8'; ctx.fillRect(0, 0, s, s);
    // marble field with faint veins
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(206,196,178,${0.1 + (i % 5) * 0.03})`;
      ctx.lineWidth = 1 + (i % 3) * 0.6;
      ctx.beginPath();
      const y0 = (i * 37) % s;
      ctx.moveTo(0, y0);
      for (let x = 0; x <= s; x += 32) ctx.lineTo(x, y0 + Math.sin((x + i * 21) * 0.03) * 9);
      ctx.stroke();
    }
    // tiled panels with blue / green borders and a floral centre
    const panelTop = s * 0.12, panelH = s * 0.44, n = 6, pw = s / n;
    for (let i = 0; i < n; i++) {
      const x = i * pw + 8, w = pw - 16;
      ctx.fillStyle = i % 2 ? '#3f6fa8' : '#5f8f52';
      ctx.fillRect(x, panelTop, w, panelH);
      ctx.fillStyle = '#f3efe2';
      ctx.fillRect(x + 5, panelTop + 5, w - 10, panelH - 10);
      ctx.strokeStyle = i % 2 ? '#3f6fa8' : '#5f8f52';
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const cy = panelTop + 18 + k * (panelH - 30) / 4;
        ctx.beginPath();
        ctx.arc(x + w / 2, cy, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 12, cy); ctx.lineTo(x + w - 12, cy);
        ctx.stroke();
      }
    }
    // cartouche row: purely geometric arabesque (eight-point stars and lozenges), no lettering
    const cTop = s * 0.6, cH = s * 0.16;
    const star = (cx, cy, r, fill) => {
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
        const rr = k % 2 ? r * 0.46 : r;
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = '#d8b45e'; ctx.lineWidth = 2.4; ctx.stroke();
    };
    for (let i = 0; i < 5; i++) {
      const x = i * (s / 5) + 14, w = s / 5 - 28;
      ctx.fillStyle = '#6d2b23';
      ctx.fillRect(x, cTop, w, cH);
      ctx.strokeStyle = '#d8b45e'; ctx.lineWidth = 3;
      ctx.strokeRect(x, cTop, w, cH);
      star(x + w / 2, cTop + cH / 2, cH * 0.36);
      ctx.strokeStyle = 'rgba(216,180,94,0.55)'; ctx.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        const lx = x + 14 + k * (w - 28) / 3, ly = cTop + cH - 8;
        ctx.beginPath(); ctx.moveTo(lx, cTop + 8); ctx.lineTo(lx + (w - 28) / 6, cTop + cH - 8); ctx.stroke();
      }
    }
    // teal band with an interlaced geometric border and stars (no calligraphy)
    const bTop = s * 0.8, bH = s * 0.2;
    ctx.fillStyle = '#2f7f72'; ctx.fillRect(0, bTop, s, bH);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, bTop, s, bH * 0.16);
    ctx.strokeStyle = '#d8b45e'; ctx.lineWidth = 3;
    ctx.strokeRect(0, bTop + 2, s, bH - 4);
    ctx.strokeStyle = 'rgba(242,223,168,0.85)'; ctx.lineWidth = 2;
    const step = s / 24;
    for (let i = 0; i <= 24; i++) {
      const x = i * step;
      ctx.beginPath();
      ctx.moveTo(x, bTop + bH * 0.3); ctx.lineTo(x + step / 2, bTop + bH * 0.5);
      ctx.lineTo(x, bTop + bH * 0.7); ctx.lineTo(x - step / 2, bTop + bH * 0.5);
      ctx.closePath(); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) star((i + 0.5) * (s / 12), bTop + bH * 0.5, bH * 0.13);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.9 });
}

export function createHaramMaterials(renderer) {
  const key = renderer || fallbackKey;
  if (matCache.has(key)) return matCache.get(key);
  const aniso = Math.min(renderer?.capabilities?.getMaxAnisotropy?.() || 4, 16);

  const columnMap = makeCanvasTex('col_albedo', 512, aniso, [2, 2], true, (ctx, s) => {
    ctx.fillStyle = '#efe8d8'; ctx.fillRect(0, 0, s, s);
    drawVeins(ctx, s, 24, '#d9ccb4', 0.28, 1.8); drawVeins(ctx, s, 14, '#c4b399', 0.16, 1.1);
  });
  const brassBump = makeCanvasTex('brass_bump', 256, aniso, [4, 4], false, (ctx, s) => {
    for (let y = 0; y < s; y += 2) { const v = 114 + ((y * 37) % 28); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, s, 2); }
  });
  const woodMap = makeCanvasTex('walnut_albedo', 512, aniso, [2, 2], true, (ctx, s) => {
    ctx.fillStyle = '#52321a'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) { ctx.fillStyle = y % 9 === 0 ? 'rgba(28,14,7,0.34)' : 'rgba(116,74,44,0.18)'; ctx.fillRect(0, y + Math.sin(y * 0.06) * 2, s, 2.2); }
  });
  const antiqueBrass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.85, roughness: 0.32, bumpMap: brassBump, bumpScale: 0.005, envMapIntensity: 1.4 });
  const goldOrnament = new THREE.MeshStandardMaterial({ color: '#d8b45e', metalness: 0.55, roughness: 0.36, bumpMap: brassBump, bumpScale: 0.006, envMapIntensity: 1.25 });
  loadOptionalTex('./textures/brass_roughness.jpg', aniso, [4, 4], false).then((r) => { if (r) { antiqueBrass.roughnessMap = r; antiqueBrass.needsUpdate = true; } });
  loadOptionalTex('./textures/gold_ornament.png', aniso, [4, 4], true).then((g) => {
    if (!g) return;
    antiqueBrass.map = g; antiqueBrass.color.set('#f5e4b8'); antiqueBrass.metalness = 0.62; antiqueBrass.roughness = 0.34; antiqueBrass.needsUpdate = true;
    goldOrnament.map = g; goldOrnament.color.set('#ffffff'); goldOrnament.needsUpdate = true;
  });

  // alternating dark/cream voussoir bands: the signature look of the Nabawi arcades
  const ablaqMap = makeCanvasTex('ablaq_bands', 128, aniso, [1, 1.6], true, (ctx, s) => {
    const bands = 4, bh = s / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 ? '#f2ecdc' : '#17171a';
      ctx.fillRect(0, i * bh, s, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(0, i * bh, s, 1.5);
    }
  });
  loadOptionalTex('./textures/calligraphy_kufic_tawbah.png', aniso, [1, 1], true).then((tex) => {
    if (!tex) return;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    materialsRef.calligraphyPanel.map = tex;
    materialsRef.calligraphyPanel.color.set('#ffffff');
    materialsRef.calligraphyPanel.needsUpdate = true;
  });
  const materials = {
    sahnMarble: buildSahnMarble(aniso),
    ablaqArch: new THREE.MeshStandardMaterial({ map: ablaqMap, roughness: 0.34, metalness: 0.02, envMapIntensity: 0.85 }),
    wallTreatment: buildWallTreatment(aniso),
    wallMarble: new THREE.MeshStandardMaterial({ map: columnMap, roughness: 0.34, metalness: 0.02, envMapIntensity: 1.0 }),
    calligraphyPanel: new THREE.MeshStandardMaterial({ color: '#d9b972', roughness: 0.5, metalness: 0.18, envMapIntensity: 0.8 }),
    haramCarpet: buildHaramCarpet(aniso, [14, 20], '#ffffff', {}, 'haram'),
    rawdahCarpet: buildHaramCarpet(aniso, [4, 4], '#ffffff', {
      field: '#2f6b45', fieldAlt: '#276039', edge: '#e8dfc4', line: '#8d2a22', orn: '#d8c99f',
    }, 'rawdah'),
    columnMarble: new THREE.MeshStandardMaterial({ map: columnMap, roughness: 0.28, metalness: 0.02, envMapIntensity: 1.05 }),
    antiqueBrass,
    goldOrnament,
    walnutWood: new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodMap, bumpScale: 0.008, roughness: 0.44, metalness: 0.04, envMapIntensity: 0.72 }),
    chandelierGlow: new THREE.MeshStandardMaterial({ color: '#fff4da', emissive: '#ffbe63', emissiveIntensity: 1.0, roughness: 0.18, metalness: 0.04, envMapIntensity: 0.6 }),
  };
  // Real PBR sets (ambientCG, CC0 - see CREDITS.md): cream marble columns, white marble floor,
  // honey wood joinery. They replace the painted-in-canvas stand-ins when they load.
  Promise.all([
    loadOptionalTex('./textures/marble_column_color.jpg', aniso, [3, 4], true),
    loadOptionalTex('./textures/marble_column_normal.jpg', aniso, [3, 4], false),
    loadOptionalTex('./textures/marble_column_rough.jpg', aniso, [3, 4], false),
  ]).then(([c, n, r]) => {
    const m = materials.columnMarble;
    if (c) { m.map = c; m.color.set('#ffffff'); }
    if (n) m.normalMap = n;
    if (r) { m.roughnessMap = r; m.roughness = 1; }
    if (c || n || r) m.needsUpdate = true;
  });
  Promise.all([
    loadOptionalTex('./textures/marble_floor_color.jpg', aniso, [16, 4], true),
    loadOptionalTex('./textures/marble_floor_normal.jpg', aniso, [16, 4], false),
    loadOptionalTex('./textures/marble_floor_rough.jpg', aniso, [16, 4], false),
  ]).then(([c, n, r]) => {
    const m = materials.wallMarble;
    if (c) { m.map = c; m.color.set('#ffffff'); }
    if (n) m.normalMap = n;
    if (r) { m.roughnessMap = r; m.roughness = 1; }
    if (c || n || r) m.needsUpdate = true;
  });
  Promise.all([
    loadOptionalTex('./textures/marble_floor_color.jpg', aniso, [6, 6], true),
    loadOptionalTex('./textures/marble_floor_normal.jpg', aniso, [6, 6], false),
    loadOptionalTex('./textures/marble_floor_rough.jpg', aniso, [6, 6], false),
  ]).then(([c, n, r]) => {
    const m = materials.sahnMarble;
    if (c) { m.map = c; m.color.set('#ffffff'); }
    if (n) { m.normalMap = n; m.bumpMap = null; }
    if (r) { m.roughnessMap = r; m.roughness = 1; }
    if (c || n || r) m.needsUpdate = true;
  });
  Promise.all([
    loadOptionalTex('./textures/wood_color.jpg', aniso, [1, 2], true),
    loadOptionalTex('./textures/wood_normal.jpg', aniso, [1, 2], false),
    loadOptionalTex('./textures/wood_rough.jpg', aniso, [1, 2], false),
  ]).then(([c, n, r]) => {
    const m = materials.walnutWood;
    if (c) { m.map = c; m.color.set('#ffffff'); }
    if (n) { m.normalMap = n; m.bumpMap = null; }
    if (r) { m.roughnessMap = r; m.roughness = 1; }
    if (c || n || r) m.needsUpdate = true;
  });
  materialsRef = materials;
  matCache.set(key, materials);
  return materials;
}
