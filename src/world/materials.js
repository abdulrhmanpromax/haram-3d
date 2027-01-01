import * as THREE from 'three';

const texCache = new Map();
const matCache = new WeakMap();
const fallbackKey = {};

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

function buildHaramCarpet(aniso, rep = [16, 24], tint = '#ffffff') {
  const map = makeCanvasTex('carpet_albedo', 512, aniso, rep, true, (ctx, s) => {
    // one prayer rug per tile: green field, cream and red borders, a mihrab arch
    ctx.fillStyle = '#2f6b45'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#2b6140';
    for (let y = 0; y < s; y += 4) { ctx.fillRect(0, y, s, 2); }
    ctx.fillStyle = '#e8dfc4'; ctx.fillRect(0, 0, s, 10); ctx.fillRect(0, s - 10, s, 10);
    ctx.fillStyle = '#a8412f'; ctx.fillRect(0, 10, s, 7); ctx.fillRect(0, s - 17, s, 7);
    ctx.strokeStyle = '#d8c99f'; ctx.lineWidth = 5; ctx.strokeRect(26, 26, s - 52, s - 52);
    ctx.strokeStyle = '#9c3a2b'; ctx.lineWidth = 3; ctx.strokeRect(38, 38, s - 76, s - 76);
    // mihrab arch
    ctx.beginPath();
    ctx.moveTo(96, s - 62); ctx.lineTo(96, 150);
    ctx.quadraticCurveTo(256, 46, 416, 150);
    ctx.lineTo(416, s - 62);
    ctx.strokeStyle = '#d8c99f'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = 'rgba(24,58,38,0.55)';
    ctx.fill();
    ctx.fillStyle = '#c9a24a';
    for (let i = 0; i < 5; i++) { ctx.fillRect(150 + i * 56, s - 90, 24, 6); }
  });
  const bumpMap = makeCanvasTex('carpet_bump', 256, aniso, [24, 24], false, (ctx, s) => {
    for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) { const v = 108 + ((x * 29 + y * 53) % 42); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, 2, 2); }
  });
  const mat = new THREE.MeshStandardMaterial({ color: tint, map, bumpMap, bumpScale: 0.012, roughness: 0.94, metalness: 0, envMapIntensity: 0.3 });
  return mat;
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

  const materials = {
    sahnMarble: buildSahnMarble(aniso),
    haramCarpet: buildHaramCarpet(aniso, [14, 20], '#ffffff'),
    rawdahCarpet: buildHaramCarpet(aniso, [4, 4], '#d7e8c8'),
    columnMarble: new THREE.MeshStandardMaterial({ map: columnMap, roughness: 0.28, metalness: 0.02, envMapIntensity: 1.05 }),
    antiqueBrass,
    goldOrnament,
    walnutWood: new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodMap, bumpScale: 0.008, roughness: 0.44, metalness: 0.04, envMapIntensity: 0.72 }),
    chandelierGlow: new THREE.MeshStandardMaterial({ color: '#fff4da', emissive: '#ffbe63', emissiveIntensity: 1.0, roughness: 0.18, metalness: 0.04, envMapIntensity: 0.6 }),
  };
  matCache.set(key, materials);
  return materials;
}
