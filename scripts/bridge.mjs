#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BRIDGE_DIR = path.resolve('drive_bridge');
const HANDOFF_PATH = path.join(BRIDGE_DIR, 'handoff', 'instinct_output.json');
const INBOX_DIR = path.join(BRIDGE_DIR, 'inbox');
const PUBLIC_DIR = path.resolve('public');
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.ogg']);
const TIMEOUT_S = 25;
const TIMEOUT_MS = TIMEOUT_S * 1000;
const report = { audio: [], scene: [], humans: [], skipped: [], failed: [] };

const rel = (p) => path.relative(process.cwd(), p);
const run = (cmd, args, timeout) => execFileSync(cmd, args, { stdio: 'inherit', ...(timeout ? { timeout } : {}) });
const isHttpUrl = (v) => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim());
const isYouTube = (url) => /(?:youtube\.com|youtu\.be)/i.test(url);
const cleanKey = (k) => String(k).replace(/\.(glb|mp3|wav|m4a|ogg)$/i, '').replace(/[^a-zA-Z0-9._-]/g, '_') || 'asset';
const pickUrl = (v) => (typeof v === 'string' ? v : String(v?.url ?? v?.direct_url ?? v?.download_url ?? v?.link ?? '')).trim();
const audioOutPath = (k) => path.join(PUBLIC_DIR, 'audio', k === 'haram_reverb_ir' ? 'haram_reverb_ir.wav' : `${k}.ogg`);
const modelOutPath = (cat, k) => path.join(PUBLIC_DIR, cat, `${k}.glb`);
const isReady = (p) => fs.existsSync(p) && fs.statSync(p).size > 0;
const errMsg = (err) =>
  err?.code === 'ETIMEDOUT' || err?.status === 28
    ? `انتهت المهلة (${TIMEOUT_S}ث)`
    : String(err?.stderr || '').trim().split('\n').pop() || err?.message || 'unknown error';
const skip = (label, reason) => { console.log(`تخطي ${label} (${reason})`); report.skipped.push(`${label} (${reason})`); };
const fail = (label, err) => { const m = errMsg(err); console.error(`فشل ${label}: ${m}`); report.failed.push(`${label} (${m})`); };

function readHead(filePath, len = 512) {
  const buf = Buffer.alloc(len);
  const fd = fs.openSync(filePath, 'r');
  try { return buf.subarray(0, fs.readSync(fd, buf, 0, len, 0)); }
  finally { fs.closeSync(fd); }
}

const isGlbFile = (p) => readHead(p, 4).toString('ascii') === 'glTF';
const isWavFile = (p) => { const h = readHead(p, 12); return h.subarray(0, 4).toString('ascii') === 'RIFF' && h.subarray(8, 12).toString('ascii') === 'WAVE'; };
function isHtmlFile(filePath) {
  const head = readHead(filePath, 512).toString('utf8').replace(/^\uFEFF/, '').trimStart();
  return /^(?:<!doctype\s+html|<html\b|<head\b|<body\b|<meta\b|<title\b|<script\b|<!--|<\?xml[\s\S]{0,120}<(?:!doctype\s+html|html\b))/i.test(head)
    || /<!doctype\s+html|<html[\s>]|<head[\s>]|<title[\s>]/i.test(head);
}

function validateDownload(filePath, isAudio) {
  if (!isReady(filePath)) throw new Error('الملف المحمّل فارغ');
  if (isHtmlFile(filePath)) throw new Error('تم رفض الملف: صفحة HTML وليست صوتاً أو مجسماً حقيقياً');
  if (!isAudio && !isGlbFile(filePath)) throw new Error('ليس ملف .glb ثنائياً صالحاً');
}

function extractEntries(node) {
  if (!node) return [];
  if (Array.isArray(node)) {
    return node.map((item, i) => {
      const url = pickUrl(item);
      const fallback = url ? path.basename(url.split('?')[0]) : `item_${i + 1}`;
      const raw = typeof item === 'string' ? fallback : (item?.name ?? item?.id ?? item?.key ?? item?.filename ?? fallback);
      return { key: cleanKey(raw), url };
    });
  }
  if (typeof node === 'object') {
    return pickUrl(node) ? extractEntries([node]) : Object.entries(node).map(([k, v]) => ({ key: cleanKey(k), url: pickUrl(v) }));
  }
  return [];
}

function downloadUrl(url, outBase, isAudio, label) {
  console.log(`جاري تحميل ${label} (مهلة ${TIMEOUT_S}ث)...`);
  let dest;
  if (isAudio && isYouTube(url)) {
    const dir = path.dirname(outBase);
    const prefix = `${path.basename(outBase)}.`;
    run('yt-dlp', ['--no-playlist', '--socket-timeout', String(TIMEOUT_S), '-f', 'bestaudio/best', '-o', `${outBase}.%(ext)s`, url], TIMEOUT_MS);
    const match = fs.readdirSync(dir).find((f) => f.startsWith(prefix) && !f.endsWith('.part'));
    if (!match) throw new Error('yt-dlp لم ينتج ملف صوت');
    dest = path.join(dir, match);
  } else {
    const urlExt = path.extname(url.split('?')[0]).toLowerCase();
    dest = `${outBase}${isAudio ? (AUDIO_EXTS.has(urlExt) ? urlExt : '.raw') : '.glb'}`;
    run('curl', ['--max-time', String(TIMEOUT_S), '-fL', '-o', dest, url], TIMEOUT_MS + 2000);
  }
  validateDownload(dest, isAudio);
  return dest;
}

function processAudio(srcPath, key) {
  if (isHtmlFile(srcPath)) throw new Error('تم رفض الملف: صفحة HTML وليست صوتاً حقيقياً');
  const outPath = audioOutPath(key);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const isReverb = key === 'haram_reverb_ir';
  console.log(`جاري معالجة الصوت ${key} -> ${rel(outPath)} ...`);
  if (isReverb && isWavFile(srcPath)) {
    fs.copyFileSync(srcPath, outPath);
  } else {
    const base = ['-nostdin', '-hide_banner', '-loglevel', 'warning', '-stats', '-y', '-i', srcPath, '-vn'];
    run('ffmpeg', isReverb ? [...base, outPath] : [...base, '-c:a', 'libopus', '-b:a', '48k', outPath]);
  }
  console.log(`تم: ${rel(outPath)}`);
  report.audio.push(rel(outPath));
}

function optimizeGlb(srcPath, category, name) {
  if (!isGlbFile(srcPath)) throw new Error('ليس ملف .glb ثنائياً صالحاً');
  const outPath = modelOutPath(category, name);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  console.log(`جاري ضغط المجسم ${category}/${name}.glb ...`);
  run('npx', ['-y', '@gltf-transform/cli', 'optimize', srcPath, outPath, '--compress', 'draco', '--texture-compress', 'webp', '--texture-size', '1024']);
  console.log(`تم: ${rel(outPath)}`);
  report[category].push(rel(outPath));
}

function processInbox() {
  console.log('==> جاري معالجة ملفات drive_bridge/inbox/ أولاً...');
  for (const cat of ['scene', 'humans']) {
    const dir = path.join(INBOX_DIR, cat);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      const src = path.join(dir, file);
      if (path.extname(file).toLowerCase() !== '.glb' || !fs.statSync(src).isFile()) continue;
      try { optimizeGlb(src, cat, cleanKey(file)); }
      catch (err) { fail(`inbox/${cat}/${file}`, err); }
    }
  }
  const seenAudio = new Set();
  for (const dir of [path.join(INBOX_DIR, 'audio'), INBOX_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      const src = path.join(dir, file);
      if (!AUDIO_EXTS.has(path.extname(file).toLowerCase()) || !fs.statSync(src).isFile()) continue;
      const key = cleanKey(file);
      if (seenAudio.has(key)) continue;
      seenAudio.add(key);
      try { processAudio(src, key); }
      catch (err) { fail(`inbox/audio/${file}`, err); }
    }
  }
}

function processHandoff(tmpDir) {
  console.log('==> جاري معالجة روابط handoff/instinct_output.json ...');
  if (!fs.existsSync(HANDOFF_PATH)) return skip('handoff/instinct_output.json', 'غير موجود');
  let data;
  try { data = JSON.parse(fs.readFileSync(HANDOFF_PATH, 'utf8')); }
  catch (err) { return fail('instinct_output.json', err); }

  const runGroup = (entries, isAudio, cat, handle) => {
    for (const { key, url } of entries) {
      const label = `${cat}:${key}`;
      const target = isAudio ? audioOutPath(key) : modelOutPath(cat, key);
      if (isReady(target)) { skip(label, `جاهز مسبقاً في ${rel(target)}`); continue; }
      if (!isHttpUrl(url)) { skip(label, 'رابط فارغ/غير صالح'); continue; }
      try { handle(downloadUrl(url, path.join(tmpDir, `${cat}_${key}`), isAudio, label), key); }
      catch (err) { fail(label, err); }
    }
  };
  runGroup(extractEntries(data.audio), true, 'audio', processAudio);
  for (const cat of ['scene', 'humans']) runGroup(extractEntries(data.models?.[cat]), false, cat, (src, k) => optimizeGlb(src, cat, k));
}

function printSummary() {
  const uniq = (a) => [...new Set(a)];
  const fmt = (a) => (a.length ? a.map((x) => `  - ${x}`).join('\n') : '  (none)');
  console.log('\n=== Haram3D Bridge Summary ===');
  console.log(`Scene (${uniq(report.scene).length}):\n${fmt(uniq(report.scene))}`);
  console.log(`Humans (${uniq(report.humans).length}):\n${fmt(uniq(report.humans))}`);
  console.log(`Audio (${uniq(report.audio).length}):\n${fmt(uniq(report.audio))}`);
  if (report.skipped.length) console.log(`Skipped (${report.skipped.length}):\n${fmt(report.skipped)}`);
  if (report.failed.length) console.log(`Failed (${report.failed.length}):\n${fmt(report.failed)}`);
}

const tmpDir = fs.mkdtempSync(path.join(tmpdir(), 'haram3d-bridge-'));
try { processInbox(); processHandoff(tmpDir); }
finally { fs.rmSync(tmpDir, { recursive: true, force: true }); printSummary(); }
