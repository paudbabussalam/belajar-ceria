// Mesin suara: efek suara & musik latar disintesis dengan Web Audio API
// (tanpa file MP3 → ringan, bebas hak cipta, selalu bisa offline),
// plus pembaca suara (Text-to-Speech) bahasa Indonesia.
import { getSettings, bus } from './store.js';
import { idb } from './db.js';

let ctx = null, master, musicBus, sfxBus, noiseBuf = null, limiterNode = null;
// Penguat: efek suara & musik dikeraskan lalu dilewatkan limiter (kompresor) agar lantang
// di speaker tablet/papan interaktif tanpa pecah.
const SFX_BOOST = 1.9, MUSIC_BOOST = 1.3;
let fallbackUsed = false;
let settings = { volMusic: 0.35, volSfx: 0.9, muted: false, musicOn: true, tts: true, ttsRate: 0.9 };
let duckLevel = 1;

getSettings().then(s => { settings = s; applyVolumes(); }).catch(() => { });
bus.addEventListener('settings', e => { settings = e.detail; applyVolumes(); });

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const nf = s => { const m = s.match(/^([A-G]#?)(\d)$/); return midi(12 * (+m[2] + 1) + NOTE[m[1]]); };

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12;
  limiter.attack.value = 0.003; limiter.release.value = 0.15;
  limiter.connect(ctx.destination); limiterNode = limiter;
  master = ctx.createGain(); master.connect(limiter);
  musicBus = ctx.createGain(); musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  noiseBuf = makeNoise(ctx);
  ctx.addEventListener?.('statechange', () => bus.dispatchEvent(new CustomEvent('audio-state', { detail: ctx.state })));
  applyVolumes();
  return ctx;
}

function makeNoise(c) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function applyVolumes() {
  const vm = settings.muted ? 0 : settings.volMusic * duckLevel;
  if (ctx) {
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.02);
    musicBus.gain.setTargetAtTime(settings.volMusic * duckLevel * MUSIC_BOOST, t, 0.08);
    sfxBus.gain.setTargetAtTime(settings.volSfx * SFX_BOOST, t, 0.02);
  }
  if (customEl) customEl.volume = Math.max(0, Math.min(1, vm));
}

// ---------- blok bangunan suara ----------
function tone(freq, start, dur, { type = 'sine', vol = 0.3, attack = 0.01, release = 0.1, bus = sfxBus, glideTo = null, filter = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, start);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + attack);
  g.gain.setValueAtTime(vol, Math.max(start + attack, start + dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  let node = o;
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
  node.connect(g); g.connect(bus);
  o.start(start); o.stop(start + dur + 0.05);
  return o;
}
function noise(start, dur, { vol = 0.2, freq = 2000, q = 1, type = 'bandpass', bus = sfxBus } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f); f.connect(g); g.connect(bus);
  src.start(start, Math.random()); src.stop(start + dur + 0.02);
}
function applause(start, dur = 1.6, vol = 0.12) {
  for (let t = 0; t < dur; t += 0.012 + Math.random() * 0.02) {
    const fade = 1 - t / dur;
    noise(start + t, 0.03 + Math.random() * 0.03, { vol: vol * fade * (0.5 + Math.random()), freq: 1200 + Math.random() * 2500, q: 1.5 });
  }
}

const SFX = {
  klik(t) { tone(880, t, 0.07, { glideTo: 1320, vol: 0.2 }); },
  tick(t) { tone(1600, t, 0.03, { type: 'square', vol: 0.08, release: 0.02, filter: 3000 }); },
  pop(t) { tone(500, t, 0.12, { glideTo: 1200, vol: 0.25 }); },
  tada(t) {
    ['C5', 'E5', 'G5'].forEach((n, i) => tone(nf(n), t + i * 0.09, 0.12, { type: 'sawtooth', vol: 0.12, filter: 2500 }));
    ['C5', 'E5', 'G5', 'C6'].forEach(n => tone(nf(n), t + 0.3, 0.9, { type: 'sawtooth', vol: 0.09, filter: 3000, release: 0.5 }));
    tone(nf('C4'), t + 0.3, 0.9, { type: 'triangle', vol: 0.25, release: 0.5 });
    noise(t + 0.3, 0.6, { vol: 0.08, freq: 8000, type: 'highpass' });
  },
  benar(t) {
    [['E6', 0], ['G#6', 0.11], ['B6', 0.22], ['E7', 0.33]].forEach(([n, d]) => {
      tone(nf(n), t + d, 0.5, { vol: 0.18, release: 0.4 });
      tone(nf(n) * 2, t + d, 0.3, { vol: 0.04, release: 0.25 });
    });
    applause(t + 0.35, 1.8, 0.14);
  },
  salah(t) {
    // "boing" lembut, tidak menakutkan
    const o = tone(330, t, 0.45, { type: 'sine', vol: 0.25, glideTo: 160, release: 0.2 });
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 12; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
    lfo.start(t); lfo.stop(t + 0.5);
    tone(262, t + 0.5, 0.25, { type: 'triangle', vol: 0.15 });
    tone(220, t + 0.75, 0.4, { type: 'triangle', vol: 0.15, release: 0.3 });
  },
  juara(t) {
    const seq = [['G4', 0, 0.15], ['C5', 0.15, 0.15], ['E5', 0.3, 0.15], ['G5', 0.45, 0.3], ['E5', 0.8, 0.15], ['G5', 0.95, 0.9]];
    seq.forEach(([n, d, len]) => {
      tone(nf(n), t + d, len, { type: 'square', vol: 0.1, filter: 2200 });
      tone(nf(n) / 2, t + d, len, { type: 'triangle', vol: 0.15 });
    });
    ['C5', 'E5', 'G5'].forEach(n => tone(nf(n), t + 0.95, 0.9, { type: 'sawtooth', vol: 0.05, filter: 2000, release: 0.6 }));
    applause(t + 1.0, 2.5, 0.16);
  },
  bintang(t) { [0, 0.07, 0.14].forEach((d, i) => tone(nf(['C6', 'E6', 'G6'][i]), t + d, 0.2, { vol: 0.1 })); },
};

// ---------- musik latar bawaan (sekuenser) ----------
const PROG = [['C3', ['C4', 'E4', 'G4']], ['A2', ['A3', 'C4', 'E4']], ['F2', ['F3', 'A3', 'C4']], ['G2', ['G3', 'B3', 'D4']]];
const MELODY = [
  ['E5', null, 'G5', null, 'C6', 'G5', 'E5', null], ['E5', null, 'A5', null, 'C6', null, 'A5', 'G5'],
  ['F5', null, 'A5', null, 'C6', 'A5', 'F5', null], ['D5', null, 'G5', 'B5', 'D6', null, 'B5', 'G5'],
  ['G5', 'E5', 'C5', null, 'E5', 'G5', 'A5', null], ['A5', null, 'E5', null, 'C5', 'D5', 'E5', null],
  ['F5', 'A5', 'C6', null, 'A5', null, 'F5', 'G5'], ['G5', null, 'F5', null, 'E5', null, 'D5', null],
];
let seqTimer = null, seqStep = 0, seqNext = 0;
const BPM = 112, STEP = 60 / BPM / 2; // not delapanan
function scheduleMusic() {
  while (seqNext < ctx.currentTime + 0.15) {
    const bar = Math.floor(seqStep / 8) % 8, pos = seqStep % 8;
    const [bass, chord] = PROG[bar % 4];
    const t = seqNext;
    if (pos === 0 || pos === 4) tone(nf(bass), t, STEP * 1.8, { type: 'triangle', vol: 0.35, bus: musicBus, release: 0.1 });
    if (pos === 2 || pos === 6) chord.forEach(n => tone(nf(n), t, STEP * 0.9, { type: 'square', vol: 0.045, bus: musicBus, filter: 1400, release: 0.08 }));
    const m = MELODY[bar][pos];
    if (m) tone(nf(m), t, STEP * 0.95, { type: 'triangle', vol: 0.16, bus: musicBus, release: 0.12 });
    if (pos % 2 === 1) noise(t, 0.04, { vol: 0.05, freq: 9000, type: 'highpass', bus: musicBus });
    if (pos === 0 || pos === 4) tone(110, t, 0.12, { vol: 0.25, glideTo: 50, bus: musicBus });
    seqStep++; seqNext += STEP;
  }
}

let customEl = null, musicPlaying = false;
async function loadCustomMusic() {
  if (customEl) { customEl.pause(); URL.revokeObjectURL(customEl.src); customEl = null; }
  const rec = settings.customMusic ? await idb.get('media', 'custom-music') : null;
  if (rec && rec.blob) {
    customEl = new Audio(URL.createObjectURL(rec.blob));
    customEl.loop = true;
    applyVolumes();
  }
}

// ---------- TTS ----------
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => v.lang === 'id-ID' && v.localService) || vs.find(v => v.lang === 'id-ID')
    || vs.find(v => /^id|^in/i.test(v.lang)) || null;
  return voice;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

// ---------- cadangan: efek suara dirender ke file WAV & diputar dengan <audio> ----------
// Dipakai jika Web Audio di perangkat tertahan (mis. WebView lama di papan interaktif).
const SFX_LEN = { juara: 3.8, benar: 2.4, tada: 1.4, salah: 1.3, bintang: 0.5, pop: 0.3, klik: 0.2, tick: 0.1 };
const wavCache = {};
function toWav(buf) {
  const data = buf.getChannelData(0), n = data.length, out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  w(36, 'data'); out.setUint32(40, n * 2, true);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
  const g = peak > 0 ? Math.min(4, 0.9 / peak) : 1;              // normalisasi ke ±90%
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i] * g)) * 0x7fff, true);
  return new Blob([out], { type: 'audio/wav' });
}
async function renderSfx(name) {
  if (wavCache[name]) return wavCache[name];
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC || !SFX[name]) return null;
  const rate = 44100, off = new OAC(1, Math.ceil(rate * (SFX_LEN[name] || 0.6)), rate);
  const saved = [ctx, sfxBus, noiseBuf];
  try {   // jadwalkan suara di konteks offline (sinkron), lalu kembalikan konteks asli
    ctx = off; sfxBus = off.createGain(); sfxBus.connect(off.destination); noiseBuf = makeNoise(off);
    SFX[name](0.01);
  } finally { [ctx, sfxBus, noiseBuf] = saved; }
  const buf = await off.startRendering();
  wavCache[name] = URL.createObjectURL(toWav(buf));
  return wavCache[name];
}
function playFallback(name) {
  if (settings.muted || !settings.volSfx) return;
  fallbackUsed = true;
  renderSfx(name).then(url => {
    if (!url) return;
    const a = new Audio(url);
    a.volume = Math.max(0, Math.min(1, settings.volSfx));
    a.play().catch(() => { });
  }).catch(() => { });
}

let unlockedOnce = false;
export const audio = {
  attachUnlock() {
    // Di layar sentuh, izin suara diberikan saat jari DIANGKAT (pointerup/touchend/click),
    // bukan saat menyentuh. Semua kejadian dipantau sampai suara benar-benar aktif.
    const unlock = () => { if (!ctx || ctx.state !== 'running') this.unlock(); };
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'click', 'keydown'])
      window.addEventListener(ev, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume().catch(() => { });
    });
    // iPhone/iPad (Safari 17+): tetap bersuara walau tombol senyap aktif
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  },
  unlock() {
    const c = ensureCtx();
    if (!c) return;
    if (c.state !== 'running') c.resume().catch(() => { });
    if (!unlockedOnce) {
      unlockedOnce = true;
      try { // bunyi hening 1 sampel: cara klasik membuka suara di iOS/WebView lama
        const b = c.createBuffer(1, 1, c.sampleRate), s0 = c.createBufferSource();
        s0.buffer = b; s0.connect(c.destination); s0.start(0);
      } catch { }
      // siapkan cadangan WAV di latar (tidak butuh izin, tidak bersuara)
      setTimeout(() => Object.keys(SFX_LEN).forEach(n => renderSfx(n).catch(() => { })), 1500);
    }
  },
  get ready() { return !!ctx && ctx.state === 'running'; },

  sfx(name) {
    if (!SFX[name]) return;
    if (!ensureCtx()) { playFallback(name); return; }
    if (ctx.state !== 'running') {
      // Web Audio tertahan: coba aktifkan, dan putar lewat cadangan <audio> agar tetap terdengar
      ctx.resume().catch(() => { });
      if (name !== 'tick') playFallback(name);
      return;
    }
    try { SFX[name](ctx.currentTime + 0.02); } catch (e) { console.warn(e); playFallback(name); }
  },

  /** Ringkasan kondisi suara untuk layar diagnosa. */
  diagnose() {
    const st = ctx ? ctx.state : 'belum dibuat';
    return {
      state: st, running: st === 'running', muted: !!settings.muted,
      volSfx: settings.volSfx, volMusic: settings.volMusic, fallback: fallbackUsed,
      sampleRate: ctx?.sampleRate, webAudio: !!(window.AudioContext || window.webkitAudioContext),
    };
  },
  /** Tes suara: aktifkan & putar bunyi benar. Mengembalikan diagnosa. */
  async test() {
    this.unlock();
    if (ctx && ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 600))]); } catch { } }
    this.sfx('benar');
    return this.diagnose();
  },

  // Drumroll selama pengacakan berputar
  _roll: null,
  startRoll() {
    if (!ensureCtx()) return;
    this.stopRoll();
    let t = ctx.currentTime;
    const loop = () => {
      while (t < ctx.currentTime + 0.2) { noise(t, 0.05, { vol: 0.16, freq: 300, q: 0.8 }); noise(t, 0.03, { vol: 0.05, freq: 3000 }); t += 0.045; }
    };
    loop(); this._roll = setInterval(loop, 50);
  },
  stopRoll() { clearInterval(this._roll); this._roll = null; },

  async startMusic() {
    if (!settings.musicOn) return;
    musicPlaying = true;
    if (settings.customMusic) {
      if (!customEl) await loadCustomMusic();
      if (customEl) { customEl.play().catch(() => { }); return; }
    }
    if (!ensureCtx() || seqTimer) return;
    seqNext = ctx.currentTime + 0.1; seqStep = 0;
    seqTimer = setInterval(scheduleMusic, 40);
    scheduleMusic();
  },
  stopMusic() {
    musicPlaying = false;
    clearInterval(seqTimer); seqTimer = null;
    if (customEl) customEl.pause();
  },
  get musicPlaying() { return musicPlaying; },
  toggleMusicPreview() { musicPlaying ? this.stopMusic() : this.startMusic(); },
  async reloadMusic() {
    settings = await getSettings();
    const was = musicPlaying;
    this.stopMusic();
    await loadCustomMusic();
    if (was) this.startMusic();
  },
  duck(on) { duckLevel = on ? 0.25 : 1; applyVolumes(); },
  setVolume(key, v) { settings[key] = v; applyVolumes(); },
  setMuted(m) { settings.muted = m; applyVolumes(); if ('speechSynthesis' in window && m) speechSynthesis.cancel(); },

  hasTTS() { return 'speechSynthesis' in window && !!(voice || pickVoice()); },
  ttsInfo() {
    if (!('speechSynthesis' in window)) return '⚠️ Browser ini tidak mendukung suara pembaca. Soal akan tampil sebagai teks besar.';
    return (voice || pickVoice()) ? `🗣️ Suara pembaca: ${voice.name}` : '⚠️ Suara bahasa Indonesia belum tersedia di perangkat ini. Di Android: Pengaturan → Bahasa → Text-to-speech → unduh Bahasa Indonesia.';
  },
  /** Bacakan teks. Selalu selesai (resolve) walau TTS macet. */
  speak(text) {
    return new Promise(resolve => {
      if (!text || !settings.tts || settings.muted || !('speechSynthesis' in window)) return resolve(false);
      const v = voice || pickVoice();
      if (!v) return resolve(false);
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang; u.rate = settings.ttsRate || 0.9; u.pitch = 1.15;
      let done = false;
      const finish = () => { if (done) return; done = true; clearTimeout(guard); this.duck(false); resolve(true); };
      u.onend = finish; u.onerror = finish;
      const guard = setTimeout(finish, 1500 + text.length * 120);
      this.duck(true);
      speechSynthesis.speak(u);
    });
  },
  stopSpeak() { if ('speechSynthesis' in window) speechSynthesis.cancel(); this.duck(false); },

  /** Untuk pengujian otomatis: puncak amplitudo keluaran (0..1+) selama `ms`. */
  async _peak(ms = 600) {
    ensureCtx();
    const an = ctx.createAnalyser(); an.fftSize = 2048; limiterNode.connect(an); // ukur SETELAH limiter = yang keluar ke speaker
    const buf = new Float32Array(an.fftSize); let peak = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) { an.getFloatTimeDomainData(buf); for (const v of buf) peak = Math.max(peak, Math.abs(v)); await new Promise(r => setTimeout(r, 20)); }
    limiterNode.disconnect(an); return peak;
  },
  _wav: name => renderSfx(name),
  _debug() { return { ctx: ctx && ctx.state, seq: !!seqTimer, custom: !!customEl, duck: duckLevel, sfx: Object.keys(SFX) }; },
};
