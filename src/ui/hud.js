import sceneConfig from '../data/sceneConfig.json';

const TIMES = [{ id: 'fajr', label: 'فجر' }, { id: 'dhuhr', label: 'ظهر' }, { id: 'maghrib', label: 'مغرب' }, { id: 'night', label: 'ليل' }];
const SURAHS = [
  { id: 'alfatiha', title: 'سورة الفاتحة', basmalah: false, url: './audio/hudhaify_alfatiha.ogg', ayat: ['بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿١﴾', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ﴿٢﴾', 'الرَّحْمَٰنِ الرَّحِيمِ ﴿٣﴾', 'مَالِكِ يَوْمِ الدِّينِ ﴿٤﴾', 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ﴿٥﴾', 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴿٦﴾', 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ ﴿٧﴾'] },
  { id: 'alikhlas', title: 'سورة الإخلاص', basmalah: true, url: './audio/hudhaify_alikhlas.ogg', ayat: ['قُلْ هُوَ اللَّهُ أَحَدٌ ﴿١﴾', 'اللَّهُ الصَّمَدُ ﴿٢﴾', 'لَمْ يَلِدْ وَلَمْ يُولَدْ ﴿٣﴾', 'وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ ﴿٤﴾'] },
  { id: 'alfalaq', title: 'سورة الفلق', basmalah: true, url: './audio/hudhaify_alfalaq.ogg', ayat: ['قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ﴿١﴾', 'مِنْ شَرِّ مَا خَلَقَ ﴿٢﴾', 'وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ﴿٣﴾', 'وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ﴿٤﴾', 'وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ ﴿٥﴾'] },
  { id: 'annas', title: 'سورة الناس', basmalah: true, url: './audio/hudhaify_annas.ogg', ayat: ['قُلْ أَعُوذُ بِرَبِّ النَّاسِ ﴿١﴾', 'مَلِكِ النَّاسِ ﴿٢﴾', 'إِلَٰهِ النَّاسِ ﴿٣﴾', 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ﴿٤﴾', 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ﴿٥﴾', 'مِنَ الْجِنَّةِ وَالنَّاسِ ﴿٦﴾'] },
];
const EXTRA_FALLBACK = [
  { id: 'yasin', title: 'سورة يس', url: './audio/hudhaify_yasin.ogg' },
  { id: 'arrahman', title: 'سورة الرحمن', url: './audio/hudhaify_arrahman.ogg' },
  { id: 'almulk', title: 'سورة الملك', url: './audio/hudhaify_almulk.ogg' },
];
const RECITATIONS = sceneConfig.audio?.recitations || [...SURAHS, ...EXTRA_FALLBACK];
const EXTRA_SURAHS = RECITATIONS.filter((r) => !SURAHS.some((s) => s.id === r.id));

const STYLES = [
  '#controls-hud #status-pill{display:none!important}#entry-screen #status-pill{position:static;display:block;margin:.85rem 0 0;padding:0;background:none;border:0;border-radius:0;backdrop-filter:none;font-size:.73rem;color:rgba(201,193,176,.46);letter-spacing:.01em}',
  '.entry-credit{position:fixed;bottom:max(.9rem,env(safe-area-inset-bottom,0px));inset-inline-end:max(1.1rem,env(safe-area-inset-right,0px));font-size:.78rem;color:rgba(236,208,139,.8);background:rgba(11,25,20,.55);border:1px solid rgba(212,175,100,.24);padding:.32rem .75rem;border-radius:999px;backdrop-filter:blur(6px)}',
  '.time-bar{position:fixed;top:max(1rem,env(safe-area-inset-top,0px));inset-inline-end:max(1rem,env(safe-area-inset-right,0px));display:flex;gap:.3rem;padding:.24rem;border-radius:999px;background:rgba(11,25,20,.72);border:1px solid var(--border-gold);backdrop-filter:blur(8px);pointer-events:auto}',
  '.time-btn{border:0;border-radius:999px;padding:.34rem .72rem;background:transparent;color:var(--text-muted);font:inherit;font-size:.82rem;font-weight:600;cursor:pointer;transition:background .2s,color .2s}.time-btn[aria-pressed="true"]{background:rgba(212,175,100,.28);color:var(--gold-bright)}',
  '#interact-prompt{position:fixed;left:50%;bottom:max(5.5rem,calc(env(safe-area-inset-bottom,0px) + 5rem));transform:translateX(-50%) translateY(8px);padding:.72rem 1.4rem;border-radius:999px;border:1px solid rgba(236,208,139,.65);background:rgba(13,31,24,.9);color:var(--gold-bright);font:inherit;font-size:.98rem;font-weight:700;cursor:pointer;pointer-events:none;opacity:0;box-shadow:0 12px 32px rgba(0,0,0,.45);backdrop-filter:blur(10px);transition:opacity .2s,transform .2s}#interact-prompt.is-visible{opacity:1;pointer-events:auto;transform:translateX(-50%) translateY(0)}',
  '#hud-toast{position:fixed;top:max(4.1rem,calc(env(safe-area-inset-top,0px) + 3.6rem));left:50%;transform:translateX(-50%) translateY(-6px);max-width:min(90vw,420px);padding:.58rem 1.15rem;border-radius:14px;background:rgba(12,29,23,.88);border:1px solid var(--border-gold);color:var(--text-main);font-size:.9rem;text-align:center;opacity:0;pointer-events:none;backdrop-filter:blur(10px);transition:opacity .28s,transform .28s}#hud-toast.is-visible{opacity:1;transform:translateX(-50%) translateY(0)}',
  '#zamzam-fx{position:fixed;inset:0;z-index:15;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 55%,rgba(165,224,235,.28),rgba(212,175,100,.1) 45%,transparent 72%)}#zamzam-fx.is-playing{animation:zamzamGlow 1.5s ease-out forwards}@keyframes zamzamGlow{0%{opacity:0;transform:scale(.96)}30%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.04)}}',
  '#quran-modal{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:1.25rem;background:rgba(6,15,12,.76);backdrop-filter:blur(10px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .28s,visibility .28s}#quran-modal.is-open{opacity:1;visibility:visible;pointer-events:auto}',
  '.quran-card{width:min(100%,580px);max-height:86dvh;display:flex;flex-direction:column;border-radius:22px;background:linear-gradient(170deg,rgba(16,35,27,.97),rgba(10,22,18,.97));border:1px solid rgba(212,175,100,.48);box-shadow:0 28px 70px rgba(0,0,0,.62);overflow:hidden}.quran-head{display:flex;align-items:center;justify-content:space-between;padding:.95rem 1.25rem;border-bottom:1px solid rgba(212,175,100,.22)}.quran-head h2{margin:0;font-size:1.15rem;color:var(--gold-bright)}',
  '.quran-close,.quran-tab,.recite-chip{border:1px solid var(--border-gold);background:transparent;color:var(--text-muted);border-radius:999px;padding:.32rem .78rem;font:inherit;font-size:.84rem;cursor:pointer}.quran-close,.quran-tab[aria-selected="true"],.recite-chip[aria-pressed="true"]{background:rgba(212,175,100,.24);border-color:var(--gold-bright);color:var(--gold-bright);font-weight:700}',
  '.quran-tabs,.quran-audio,.quran-playlist{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;padding:.65rem 1.25rem;border-bottom:1px solid rgba(255,255,255,.07)}.quran-playlist{border-bottom:0;border-top:1px solid rgba(212,175,100,.2);background:rgba(8,20,16,.55)}.quran-pl-label{font-size:.8rem;color:rgba(236,208,139,.82);margin-inline-end:.25rem}',
  '.quran-body{padding:1.25rem 1.45rem 1.45rem;overflow-y:auto;text-align:center;user-select:text;-webkit-user-select:text}.quran-basmalah{margin:0 0 .9rem;color:var(--gold-bright);font-size:1.1rem;opacity:.92}.quran-verses{margin:0;font-size:clamp(1.14rem,2.6vw,1.38rem);line-height:2.2;color:#faf4e6;font-family:"Amiri","Traditional Arabic","Geeza Pro","Segoe UI",serif}',
  '#recite-menu{position:fixed;bottom:max(4.6rem,calc(env(safe-area-inset-bottom,0px) + 4.2rem));inset-inline-start:max(1rem,env(safe-area-inset-left,0px));z-index:24;display:none;flex-direction:column;gap:.42rem;min-width:210px;padding:.7rem;border-radius:16px;background:rgba(10,24,19,.93);border:1px solid rgba(212,175,100,.42);backdrop-filter:blur(10px);pointer-events:auto}#recite-menu.is-open{display:flex}#recite-menu .recite-title{font-size:.78rem;color:var(--gold-bright);font-weight:700;padding-bottom:.2rem;border-bottom:1px solid rgba(212,175,100,.2)}',
].join('');

const el = (tag, attrs = {}, text = '') => {
  const n = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (text) n.textContent = text; return n;
};

export class HaramHUD {
  constructor({ onAdhanToggle, onTimeChange, onInteract, onPrayerToggle, initialTime = 'dhuhr' }) {
    this.onCloseQuran = null; this.toastTimer = null; this.currentSurahIdx = 0;
    this.playingId = null; this.reverbOn = true; this.reciteCtx = null; this.dryGain = null; this.wetGain = null;
    this.audioEl = new Audio(); this.audioEl.preload = 'none';
    this.audioEl.addEventListener('ended', () => { this.playingId = null; this.#syncAudioUI(); });
    this.audioEl.addEventListener('error', () => { if (!this.playingId) return; this.playingId = null; this.#syncAudioUI(); this.showToast('ملف التلاوة غير متوفر حالياً'); });

    if (!document.getElementById('phase2-hud-styles')) document.head.appendChild(el('style', { id: 'phase2-hud-styles' }, STYLES));
    document.getElementById('entry-screen')?.appendChild(el('div', { class: 'entry-credit' }, 'أذان الفجر: Masmaa (هبة شهاب) • التلاوة: الشيخ علي الحذيفي'));
    const statusPill = document.getElementById('status-pill'), entryCard = document.querySelector('#entry-screen .entry-card');
    if (statusPill && entryCard) entryCard.appendChild(statusPill);

    const root = document.getElementById('controls-hud') || document.body, timeBar = el('div', { class: 'time-bar', 'aria-label': 'أوقات اليوم' });
    this.timeButtons = TIMES.map(({ id, label }) => {
      const btn = el('button', { type: 'button', class: 'time-btn', 'data-time': id, 'aria-pressed': String(id === initialTime) }, label);
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.setTimeActive(id); onTimeChange?.(id); });
      timeBar.appendChild(btn); return btn;
    });
    this.adhanBtn = el('button', { id: 'adhan-btn', type: 'button', class: 'hud-btn', 'aria-pressed': 'false' }, 'تشغيل الأذان');
    this.adhanBtn.addEventListener('click', (e) => { e.stopPropagation(); onAdhanToggle?.(); });
    this.reciteBtn = el('button', { id: 'recite-btn', type: 'button', class: 'hud-btn', 'aria-pressed': 'false' }, 'تلاوة الحرم');
    this.reciteBtn.addEventListener('click', (e) => { e.stopPropagation(); this.reciteMenu.classList.toggle('is-open'); });
    root.querySelector('.action-bar')?.prepend(this.adhanBtn, this.reciteBtn);

    this.prayerBtn = document.getElementById('prayer-btn');
    this.prayerBtn?.addEventListener('click', (e) => { e.stopPropagation(); onPrayerToggle?.(); });
    this.helpBtn = document.getElementById('help-btn');
    this.helpCard = document.getElementById('help-card');
    this.helpBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = this.helpCard.classList.toggle('is-open');
      this.helpBtn.setAttribute('aria-expanded', String(open));
      this.helpCard.setAttribute('aria-hidden', String(!open));
    });

    this.promptBtn = el('button', { id: 'interact-prompt', type: 'button' });
    this.promptBtn.addEventListener('click', (e) => { e.stopPropagation(); onInteract?.(); });
    this.toastEl = el('div', { id: 'hud-toast', role: 'status', 'aria-live': 'polite' });
    this.reciteMenu = this.#buildReciteMenu();
    root.append(timeBar, this.promptBtn, this.toastEl, this.reciteMenu);
    this.zamzamFx = el('div', { id: 'zamzam-fx', 'aria-hidden': 'true' }); document.body.appendChild(this.zamzamFx);
    this.#buildQuranModal();
  }

  #buildReciteMenu() {
    const box = el('div', { id: 'recite-menu', 'aria-label': 'قائمة التلاوات الصوتية' });
    box.appendChild(el('div', { class: 'recite-title' }, 'تلاوات الحرم — الشيخ الحذيفي'));
    this.menuBtns = EXTRA_SURAHS.map((r) => {
      const b = el('button', { type: 'button', class: 'recite-chip', 'data-recite-id': r.id, 'aria-pressed': 'false' }, `▶ ${r.title}`);
      b.addEventListener('click', (e) => { e.stopPropagation(); this.#toggleRecitation(r); });
      box.appendChild(b); return b;
    });
    this.menuModeBtn = el('button', { type: 'button', class: 'recite-chip', 'aria-pressed': 'true' }, 'صدى الحرم: مفعّل');
    this.menuModeBtn.addEventListener('click', (e) => { e.stopPropagation(); this.#toggleReverb(); });
    box.appendChild(this.menuModeBtn); return box;
  }

  #buildQuranModal() {
    this.modal = el('section', { id: 'quran-modal', role: 'dialog', 'aria-modal': 'true', 'aria-hidden': 'true' });
    this.modal.innerHTML = '<div class="quran-card"><div class="quran-head"><h2>المصحف الشريف</h2><button type="button" class="quran-close">إغلاق</button></div><div class="quran-tabs" role="tablist"></div><div class="quran-audio"></div><div class="quran-body"><p class="quran-basmalah"></p><p class="quran-verses"></p></div><div class="quran-playlist"><span class="quran-pl-label">قائمة تلاوة الحرم:</span></div></div>';
    document.body.appendChild(this.modal);
    this.modal.querySelector('.quran-close').addEventListener('click', () => this.closeQuran());
    this.modal.addEventListener('click', (e) => { if (e.target === this.modal) this.closeQuran(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isQuranOpen()) this.closeQuran(); });
    const tabs = this.modal.querySelector('.quran-tabs');
    this.surahTabs = SURAHS.map((s, idx) => { const b = el('button', { type: 'button', class: 'quran-tab', role: 'tab' }, s.title); b.addEventListener('click', () => this.#renderSurah(idx)); tabs.appendChild(b); return b; });
    this.surahPlayBtn = el('button', { type: 'button', class: 'recite-chip', 'aria-pressed': 'false' }, '▶ استماع للسورة (الحذيفي)');
    this.surahPlayBtn.addEventListener('click', () => { const s = SURAHS[this.currentSurahIdx]; this.#toggleRecitation(RECITATIONS.find((r) => r.id === s.id) || s); });
    this.modalModeBtn = el('button', { type: 'button', class: 'recite-chip', 'aria-pressed': 'true' }, 'صدى الحرم');
    this.modalModeBtn.addEventListener('click', () => this.#toggleReverb());
    this.modal.querySelector('.quran-audio').append(this.surahPlayBtn, this.modalModeBtn);
    const pl = this.modal.querySelector('.quran-playlist');
    this.playlistBtns = EXTRA_SURAHS.map((r) => { const b = el('button', { type: 'button', class: 'recite-chip', 'data-recite-id': r.id, 'aria-pressed': 'false' }, r.title); b.addEventListener('click', () => this.#toggleRecitation(r)); pl.appendChild(b); return b; });
    this.#renderSurah(0);
  }

  async #ensureReciteAudio() {
    if (this.reciteCtx) { if (this.reciteCtx.state === 'suspended') await this.reciteCtx.resume().catch(() => {}); return; }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const ctx = new Ctx(), src = ctx.createMediaElementSource(this.audioEl);
      this.dryGain = ctx.createGain(); this.wetGain = ctx.createGain();
      src.connect(this.dryGain); this.dryGain.connect(ctx.destination);
      this.reciteCtx = ctx; this.#applyReciteMix();
      fetch(sceneConfig.audio?.reverbIr || './audio/haram_reverb_ir.wav').then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((b) => (b && b.byteLength > 64 ? ctx.decodeAudioData(b) : null))
        .then((buf) => { if (!buf) return; const conv = ctx.createConvolver(); conv.buffer = buf; src.connect(conv); conv.connect(this.wetGain); this.wetGain.connect(ctx.destination); }).catch(() => {});
    } catch { this.audioEl.volume = 0.62; }
  }

  #applyReciteMix() {
    if (this.dryGain && this.wetGain && this.reciteCtx) {
      const t = this.reciteCtx.currentTime;
      this.dryGain.gain.setTargetAtTime(this.reverbOn ? 0.68 : 0.48, t, 0.12);
      this.wetGain.gain.setTargetAtTime(this.reverbOn ? 0.42 : 0, t, 0.12);
    } else this.audioEl.volume = this.reverbOn ? 0.68 : 0.44;
  }

  #toggleReverb() { this.reverbOn = !this.reverbOn; this.#applyReciteMix(); this.#syncAudioUI(); }

  async #toggleRecitation(rec) {
    if (this.playingId === rec.id && !this.audioEl.paused) { this.audioEl.pause(); this.playingId = null; this.#syncAudioUI(); return; }
    await this.#ensureReciteAudio();
    this.playingId = rec.id; this.audioEl.src = rec.url; this.audioEl.currentTime = 0; this.#syncAudioUI();
    try { await this.audioEl.play(); this.showToast(`تلاوة ${rec.title} — الشيخ علي الحذيفي`); }
    catch { this.playingId = null; this.#syncAudioUI(); this.showToast('ملف التلاوة غير متوفر حالياً'); }
  }

  #syncAudioUI() {
    const cur = SURAHS[this.currentSurahIdx], curPlaying = this.playingId === cur.id, active = RECITATIONS.find((r) => r.id === this.playingId);
    this.surahPlayBtn.textContent = curPlaying ? '⏸ إيقاف التلاوة' : '▶ استماع للسورة (الحذيفي)';
    this.surahPlayBtn.setAttribute('aria-pressed', String(curPlaying));
    this.modalModeBtn.textContent = this.reverbOn ? 'صدى الحرم' : 'استماع هادئ'; this.modalModeBtn.setAttribute('aria-pressed', String(this.reverbOn));
    this.menuModeBtn.textContent = this.reverbOn ? 'صدى الحرم: مفعّل' : 'الوضع: استماع هادئ'; this.menuModeBtn.setAttribute('aria-pressed', String(this.reverbOn));
    this.reciteBtn.textContent = active ? `⏸ ${active.title}` : 'تلاوة الحرم'; this.reciteBtn.setAttribute('aria-pressed', String(Boolean(active)));
    [...this.playlistBtns, ...this.menuBtns].forEach((b) => {
      const on = b.dataset.reciteId === this.playingId, rec = EXTRA_SURAHS.find((r) => r.id === b.dataset.reciteId);
      b.setAttribute('aria-pressed', String(on));
      if (rec && this.menuBtns.includes(b)) b.textContent = `${on ? '⏸' : '▶'} ${rec.title}`;
    });
  }

  #renderSurah(idx) {
    this.currentSurahIdx = idx; const surah = SURAHS[idx], bas = this.modal.querySelector('.quran-basmalah');
    this.surahTabs.forEach((b, i) => b.setAttribute('aria-selected', String(i === idx)));
    bas.textContent = surah.basmalah ? 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' : ''; bas.style.display = surah.basmalah ? 'block' : 'none';
    this.modal.querySelector('.quran-verses').textContent = surah.ayat.join(' ');
    this.#syncAudioUI();
  }

  setPrayer(active, phaseLabel = '') {
    if (!this.prayerBtn) return;
    this.prayerBtn.textContent = active ? `الصلاة: ${phaseLabel || 'جارية'}` : 'الصلاة';
    this.prayerBtn.setAttribute('aria-pressed', String(active));
  }

  setProgress(pct) {
    const bar = document.getElementById('load-bar');
    if (!bar) return;
    const span = bar.querySelector('span');
    if (span) span.style.width = `${Math.max(8, Math.min(100, Math.round(pct)))}%`;
    if (pct >= 100) bar.classList.add('is-done');
  }

  setStatus(text) {
    const pill = document.getElementById('status-pill');
    if (pill) pill.textContent = text;
  }

  setPrompt(target) { this.promptBtn.classList.toggle('is-visible', Boolean(target)); if (target) this.promptBtn.textContent = target.label; }
  setAdhanPlaying(playing) { this.adhanBtn.textContent = playing ? 'إيقاف الأذان' : 'تشغيل الأذان'; this.adhanBtn.setAttribute('aria-pressed', String(playing)); }
  setTimeActive(id) { this.timeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.time === id))); }
  openQuran(onClose) { this.onCloseQuran = onClose || null; this.reciteMenu.classList.remove('is-open'); this.modal.classList.add('is-open'); this.modal.setAttribute('aria-hidden', 'false'); }
  closeQuran() { if (!this.isQuranOpen()) return; this.modal.classList.remove('is-open'); this.modal.setAttribute('aria-hidden', 'true'); const cb = this.onCloseQuran; this.onCloseQuran = null; cb?.(); }
  isQuranOpen() { return this.modal.classList.contains('is-open'); }
  showToast(msg) { this.toastEl.textContent = msg; this.toastEl.classList.add('is-visible'); clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => this.toastEl.classList.remove('is-visible'), 3200); }
  showZamzamEffect() { this.zamzamFx.classList.remove('is-playing'); void this.zamzamFx.offsetWidth; this.zamzamFx.classList.add('is-playing'); this.showToast('بسم الله — ماء زمزم لما شُرب له، هنيئاً مريئاً'); }
}
