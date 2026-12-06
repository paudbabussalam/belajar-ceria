// MODE MAIN — tampilan layar penuh untuk anak.
// Alur: Persiapan → (Acak murid) → Soal → Umpan balik → … → Juara
import { h, toast, modal, shuffle, randInt, pick, sleep, localDate } from '../util.js';
import { list, get, save, getSettings, setSettings } from '../store.js';
import { meta } from '../db.js';
import { auth } from '../auth.js';
import { audio } from '../audio.js';
import { confetti, confettiRain } from '../confetti.js';
import { mascotSVG } from '../mascot.js';
import { renderQuestion, speechText } from '../qview.js';
import { setQuestions } from './sets.js';

export const fullscreen = true;

const PUJIAN = ['Hebat!', 'Pintar sekali!', 'Luar biasa!', 'Kamu keren!', 'Tepat sekali!', 'Mantap!', 'Bagus sekali!'];
const SEMANGAT = ['Ayo coba lagi!', 'Hampir benar, coba lagi ya!', 'Tidak apa-apa, coba sekali lagi!'];
const MODES = {
  keduanya: { label: '🎲 Acak murid + soal', info: 'Nama murid diacak, lalu murid terpilih menjawab soal di layar.' },
  murid: { label: '👧 Acak murid saja', info: 'Hanya mengacak nama. Guru bertanya langsung, lalu menandai benar/salah.' },
  soal: { label: '📋 Soal untuk satu kelas', info: 'Tanpa acak nama. Soal dijawab bersama-sama oleh seluruh kelas.' },
};
const today = () => localDate();

export async function render(el, _params, query) {
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let timerIv = null, stopRain = null, gameRunning = false, keyHandler = null;

  // ---------- kerangka layar ----------
  const root = h('div', { class: 'play', id: 'play-root' });
  // awan diletakkan di lapisan langit sendiri yang terpotong, supaya awan yang bergerak keluar
  // layar tidak membuat area permainan bisa tergeser ke samping
  const sky = h('div', { class: 'sky', 'aria-hidden': 'true' });
  root.append(sky);
  for (let i = 0; i < 4; i++) sky.append(h('div', { class: 'cloud', style: { width: (90 + i * 30) + 'px', height: (30 + i * 8) + 'px', top: (6 + i * 9) + '%', animationDuration: (60 + i * 25) + 's', animationDelay: (-i * 17) + 's' } }));
  const titleEl = h('span', { class: 'title' }, 'Ceria Belajar');
  const progressEl = h('span', { class: 'progress-stars', style: { display: 'none' } });
  const muteBtn = h('button', { class: 'play-btn-round', 'aria-label': 'Suara', title: 'Bisukan / nyalakan suara (M)' }, '🔊');
  const top = h('div', { class: 'play-top' },
    h('button', { class: 'play-btn-round', 'aria-label': 'Keluar', title: 'Keluar', onclick: () => exitPlay() }, '✕'),
    titleEl, h('span', { class: 'spacer' }), progressEl,
    h('button', { class: 'play-btn-round', 'aria-label': 'Layar penuh', title: 'Layar penuh', onclick: toggleFullscreen }, '⛶'),
    muteBtn,
    h('button', { class: 'play-btn-round', 'aria-label': 'Panel guru', title: 'Panel guru', id: 'btn-panel', onclick: () => togglePanel() }, '⚙️'));
  const stage = h('div', { class: 'play-stage', id: 'play-stage' });
  const mascotEl = h('div', { class: 'mascot-corner', html: mascotSVG('normal', 130) });
  const feedbackEl = h('div', { class: 'feedback', style: { display: 'none' } });
  root.append(top, stage, mascotEl, feedbackEl);
  el.append(root);

  let settings = await getSettings();
  const setMood = mood => { mascotEl.innerHTML = mascotSVG(mood, 130); };
  const refreshMute = () => { muteBtn.textContent = settings.muted ? '🔇' : '🔊'; };
  muteBtn.onclick = async () => { settings = await setSettings({ muted: !settings.muted }); audio.setMuted(settings.muted); refreshMute(); };
  refreshMute();

  // ---------- data ----------
  const [kelasAll, setsAll, catsAll, soalAll] = await Promise.all([list('classes'), list('question_sets'), list('categories'), list('questions')]);
  kelasAll.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const last = (await meta.get('lastPlay', {})) || {};
  const cfg = {
    classId: query.get('kelas') || last.classId || kelasAll[0]?.id || null,
    source: query.get('paket') ? 'paket:' + query.get('paket') : (last.source || (setsAll[0] ? 'paket:' + setsAll[0].id : 'semua')),
    mode: last.mode || settings.mode || 'keduanya',
    acakSoal: last.acakSoal ?? false, noRepeat: last.noRepeat ?? settings.noRepeat,
    retry: last.retry ?? settings.retry, timer: last.timer ?? settings.timer, jumlah: last.jumlah ?? 0,
  };
  if (cfg.source.startsWith('paket:') && !setsAll.some(s => 'paket:' + s.id === cfg.source)) cfg.source = 'semua';
  if (!kelasAll.some(k => k.id === cfg.classId)) cfg.classId = kelasAll[0]?.id || null;
  const pk = query.get('paket') && setsAll.find(s => s.id === query.get('paket'));
  if (pk && pk.class_ids?.length && !pk.class_ids.includes(cfg.classId)) cfg.classId = pk.class_ids[0];

  let absent = new Set();
  const loadAbsent = async () => { absent = new Set(cfg.classId ? await meta.get(`hadir:${cfg.classId}:${today()}`, []) : []); };
  const saveAbsent = () => cfg.classId && meta.set(`hadir:${cfg.classId}:${today()}`, [...absent]);
  await loadAbsent();

  // ======================= PERSIAPAN =======================
  async function showSetup() {
    gameRunning = false;
    stopTimer(); audio.stopSpeak();
    progressEl.style.display = 'none';
    titleEl.textContent = 'Persiapan Permainan';
    setMood('normal'); mascotEl.style.display = 'none';
    const wrap = h('div', { class: 'setup-wrap' });
    const prevScroll = currentStage.scrollTop || 0;
    currentStage.replaceWith(wrap); currentStage = wrap;

    const murid = (await list('students', s => s.class_id === cfg.classId && s.aktif !== false)).sort((a, b) => (a.nama_panggilan || a.nama_lengkap).localeCompare(b.nama_panggilan || b.nama_lengkap, 'id'));
    const setsForClass = setsAll.filter(s => !s.class_ids?.length || s.class_ids.includes(cfg.classId));
    const msg = h('p', { role: 'alert', style: { color: 'var(--red)', fontWeight: 700, minHeight: '1.2em', margin: '8px 0 0' } });
    const needSoal = cfg.mode !== 'murid', needMurid = cfg.mode !== 'soal';
    const sel = (label, value, options, on) => h('label', { class: 'field', style: { flex: 1, minWidth: '160px' } }, h('span', label),
      h('select', { class: 'input', onchange: e => on(e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: String(value) === String(v) }, l))));
    const redraw = () => showSetup();

    const card = h('div', { class: 'card setup-card stack' },
      h('h2', { style: { margin: 0 } }, '🎮 Ayo Main!'),
      !kelasAll.length ? h('div', { class: 'empty' }, h('p', 'Belum ada kelas. Buat kelas & murid dulu.'), h('a', { class: 'btn btn-primary', href: '#/kelas' }, 'Ke Kelas & Murid')) : [
        h('div', { class: 'field' }, h('span', '1. Pilih kelas'), h('div', { class: 'chips' }, kelasAll.map(k =>
          h('button', { class: 'chip' + (k.id === cfg.classId ? ' on' : ''), 'data-class': k.id, onclick: async () => { cfg.classId = k.id; await loadAbsent(); redraw(); } }, `${k.ikon || ''} ${k.nama}`)))),
        h('div', { class: 'field' }, h('span', '2. Cara bermain'), h('div', { class: 'chips' }, Object.entries(MODES).map(([k, m]) =>
          h('button', { class: 'chip' + (cfg.mode === k ? ' on' : ''), 'data-mode': k, onclick: () => { cfg.mode = k; redraw(); } }, m.label))),
          h('small', { class: 'subtle' }, MODES[cfg.mode].info)),
        needSoal ? h('div', { class: 'row', style: { alignItems: 'flex-end' } },
          sel('3. Soal yang dimainkan', cfg.source, [
            ...setsForClass.map(s => ['paket:' + s.id, '🎁 ' + s.nama]),
            ['semua', `📚 Semua soal (${soalAll.length})`],
            ...catsAll.filter(c => soalAll.some(q => q.category_id === c.id)).map(c => ['kategori:' + c.id, `${c.ikon || '📁'} Kategori: ${c.nama} (${soalAll.filter(q => q.category_id === c.id).length})`]),
          ], v => { cfg.source = v; }),
          sel('Jumlah soal', cfg.jumlah, [[0, 'Semua'], [5, '5 soal'], [10, '10 soal'], [15, '15 soal'], [20, '20 soal']], v => { cfg.jumlah = +v; })) : null,
        needSoal ? h('div', { class: 'row', style: { alignItems: 'flex-end' } },
          sel('Kesempatan mencoba lagi', cfg.retry, [[0, 'Tidak ada'], [1, '1 kali'], [2, '2 kali']], v => { cfg.retry = +v; }),
          sel('Batas waktu', cfg.timer, [[0, 'Tanpa batas'], [15, '15 detik'], [30, '30 detik'], [60, '60 detik']], v => { cfg.timer = +v; })) : null,
        h('div', { class: 'row' },
          needSoal ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: cfg.acakSoal, onchange: e => { cfg.acakSoal = e.target.checked; } }), 'Acak urutan soal') : null,
          needMurid ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: cfg.noRepeat, onchange: e => { cfg.noRepeat = e.target.checked; } }), 'Semua murid dapat giliran dulu sebelum terulang') : null),
        needMurid ? h('div', { class: 'field' },
          h('span', `4. Siapa yang hadir hari ini? `, h('small', `(${murid.filter(m => !absent.has(m.id)).length} dari ${murid.length} hadir — sentuh untuk menandai tidak hadir)`)),
          murid.length ? h('div', { class: 'attend' }, murid.map(m => h('button', {
            class: absent.has(m.id) ? 'absent' : '', 'data-student': m.id, 'aria-pressed': String(!absent.has(m.id)),
            onclick: () => { absent.has(m.id) ? absent.delete(m.id) : absent.add(m.id); saveAbsent(); redraw(); }
          }, h('span', { class: 'ava' }, m.avatar || '🙂'), m.nama_panggilan || m.nama_lengkap)))
            : h('p', { class: 'subtle' }, 'Kelas ini belum punya murid aktif. ', h('a', { href: '#/kelas/' + cfg.classId }, 'Tambah murid'))) : null,
        soundCheck(),
        msg,
        h('button', { class: 'go-btn green', id: 'btn-start', style: { width: '100%' }, onclick: () => startGame(murid, msg) }, '▶ Mulai!'),
      ]);
    wrap.append(card);
    wrap.scrollTop = prevScroll;
  }
  let currentStage = stage;

  /** Baris "Tes suara" di layar persiapan: cek suara sebelum anak bermain. */
  function soundCheck() {
    const status = h('span', { class: 'subtle', id: 'sound-status' });
    const show = d => {
      if (d.muted) status.replaceChildren(h('b', { style: { color: 'var(--red)' } }, '🔇 Suara sedang DIBISUKAN. '), h('button', { class: 'btn btn-sm', id: 'btn-unmute', onclick: async () => { settings = await setSettings({ muted: false }); audio.setMuted(false); refreshMute(); show(await audio.test()); } }, 'Nyalakan suara'));
      else if (!d.volSfx) status.replaceChildren(h('b', { style: { color: 'var(--red)' } }, 'Volume efek suara 0%. Atur di Panel Guru ⚙️ atau Pengaturan.'));
      else if (d.running) status.replaceChildren('✅ Suara aktif. Tidak terdengar? Naikkan volume perangkat / speaker, matikan mode senyap.');
      else if (d.fallback || !d.webAudio) status.replaceChildren('✅ Suara memakai mode cadangan. Tidak terdengar? Naikkan volume perangkat.');
      else status.replaceChildren('⚠️ Browser menahan suara. Ketuk "Tes suara" sekali lagi.');
    };
    const d0 = audio.diagnose();
    if (d0.muted) show(d0);
    return h('div', { class: 'row', style: { background: '#F3EEFF', borderRadius: '14px', padding: '8px 12px' } },
      h('button', { class: 'btn btn-sm', id: 'btn-sound-test', type: 'button', onclick: async () => show(await audio.test()) }, '🔊 Tes suara'),
      status);
  }
  function useStage() {
    if (currentStage !== stage) { currentStage.replaceWith(stage); currentStage = stage; }
    root.scrollLeft = 0; root.scrollTop = 0;
    stage.replaceChildren();
    mascotEl.style.display = '';
    return stage;
  }

  // ======================= PERMAINAN =======================
  const G = {};
  async function startGame(murid, msg) {
    const needSoal = cfg.mode !== 'murid', needMurid = cfg.mode !== 'soal';
    let questions = [];
    if (needSoal) {
      if (cfg.source.startsWith('paket:')) questions = await setQuestions(cfg.source.slice(6));
      else if (cfg.source.startsWith('kategori:')) questions = soalAll.filter(q => q.category_id === cfg.source.slice(9));
      else questions = soalAll.slice();
      if (cfg.acakSoal) questions = shuffle(questions);
      if (cfg.jumlah > 0) questions = questions.slice(0, cfg.jumlah);
      if (!questions.length) { msg.textContent = 'Belum ada soal di pilihan ini.'; return; }
    }
    const players = needMurid ? murid.filter(m => !absent.has(m.id)) : [];
    if (needMurid && !players.length) { msg.textContent = 'Tidak ada murid yang hadir.'; return; }
    await meta.set('lastPlay', { ...cfg });

    const kelas = kelasAll.find(k => k.id === cfg.classId);
    const judul = needSoal ? (cfg.source.startsWith('paket:') ? setsAll.find(s => 'paket:' + s.id === cfg.source)?.nama
      : cfg.source.startsWith('kategori:') ? 'Kategori ' + catsAll.find(c => 'kategori:' + c.id === cfg.source)?.nama : 'Semua soal') : 'Acak murid';
    Object.assign(G, {
      questions, qi: 0, players, pool: shuffle(players), current: null,
      stars: Object.fromEntries(players.map(p => [p.id, 0])), turns: Object.fromEntries(players.map(p => [p.id, 0])),
      benar: 0, total: 0, locked: false, attempts: 0, q: null,
      session: await save('game_sessions', { class_id: cfg.classId, set_id: cfg.source.startsWith('paket:') ? cfg.source.slice(6) : null, judul, mode: cfg.mode, mulai: new Date().toISOString(), selesai: null }),
    });
    titleEl.textContent = `${kelas?.ikon || ''} ${kelas?.nama || ''}`;
    gameRunning = true;
    audio.unlock();
    audio.startMusic();
    updateProgress();
    tryFullscreen();
    nextTurn();
  }

  function updateProgress() {
    progressEl.style.display = '';
    progressEl.textContent = cfg.mode === 'murid' ? `⭐ ${G.benar}  ·  🎯 ${G.total} giliran` : `Soal ${Math.min(G.qi + 1, G.questions.length)}/${G.questions.length}  ·  ⭐ ${G.benar}`;
  }

  function nextTurn() {
    hideFeedback(); stopTimer();
    if (cfg.mode !== 'murid' && G.qi >= G.questions.length) return endGame();
    updateProgress();
    if (cfg.mode === 'soal') showQuestion(); else showSpinner();
  }

  // ---------- pengacak nama ----------
  function pickStudent() {
    if (!cfg.noRepeat) {
      let p = pick(G.players);
      if (G.players.length > 1 && G.current && p.id === G.current.id) p = pick(G.players.filter(x => x.id !== G.current.id));
      return p;
    }
    if (!G.pool.length) {
      G.pool = shuffle(G.players);
      if (G.players.length > 1 && G.current && G.pool[G.pool.length - 1].id === G.current.id) G.pool.unshift(G.pool.pop());
      toast('Semua murid sudah dapat giliran. Putaran baru! 🎉', 'info');
    }
    return G.pool.pop();
  }

  function showSpinner() {
    G.spinToken = (G.spinToken || 0) + 1; G.spinning = false; audio.stopRoll();
    const s = useStage(); setMood('normal');
    const ava = h('div', { class: 'spin-ava' }, '❓');
    const name = h('div', { class: 'spin-name' }, 'Siapa ya?');
    const box = h('div', { class: 'spin-box', id: 'spin-box' }, ava, name);
    const btn = h('button', { class: 'go-btn', id: 'btn-spin', onclick: () => spin() }, '🎲 ACAK!');
    const actions = h('div', { class: 'row', style: { justifyContent: 'center' } }, btn);
    s.append(box, actions);
    G.spinUI = { ava, name, box, actions, btn };
  }

  async function spin() {
    if (G.spinning) return;
    G.spinning = true;
    const token = G.spinToken;
    const alive = () => gameRunning && token === G.spinToken;
    const { ava, name, box, actions, btn } = G.spinUI;
    btn.disabled = true; btn.style.visibility = 'hidden';
    box.classList.remove('winner'); box.classList.add('rolling');
    const winner = pickStudent();
    audio.startRoll();
    const n = G.players.length;
    // jeda makin lama → efek melambat (± 3 detik)
    const delays = [];
    let d = 50; while (d < 400) { delays.push(d); d *= 1.12; }
    let idx = randInt(n);
    for (let i = 0; i < delays.length; i++) {
      if (!alive()) { if (cfg.noRepeat && token !== G.spinToken) G.pool.push(winner); return; }
      idx = (idx + 1 + (n > 2 ? randInt(n - 1) : 0)) % n;
      let shown = G.players[idx];
      if (i === delays.length - 1) shown = winner;
      ava.textContent = shown.avatar || '🙂';
      name.textContent = shown.nama_panggilan || shown.nama_lengkap;
      audio.sfx('tick');
      await sleep(delays[i]);
    }
    if (!alive()) return;
    audio.stopRoll();
    ava.textContent = winner.avatar || '🙂'; name.textContent = winner.nama_panggilan || winner.nama_lengkap;
    box.classList.remove('rolling'); box.classList.add('winner');
    audio.sfx('tada'); confetti({ amount: 80, origin: { x: 0.5, y: 0.45 } }); setMood('senang');
    G.current = winner; G.turns[winner.id] = (G.turns[winner.id] || 0) + 1;
    G.spinning = false;
    const sebut = winner.nama_panggilan || winner.nama_lengkap;
    if (cfg.mode === 'murid') {
      actions.replaceChildren(
        h('button', { class: 'go-btn green', id: 'btn-mark-ok', onclick: () => markVerbal(true) }, '✅ Benar'),
        h('button', { class: 'go-btn', id: 'btn-mark-no', style: { marginLeft: '12px', background: '#FF8787', boxShadow: '0 8px 0 #E03131' }, onclick: () => markVerbal(false) }, '❌ Belum'),
        h('button', { class: 'go-btn', style: { marginLeft: '12px', background: '#fff', color: 'var(--ink)', boxShadow: '0 8px 0 #ccc' }, onclick: () => showSpinner() }, '🎲 Acak lagi'));
      audio.speak(`Ayo, ${sebut}!`);
    } else {
      actions.replaceChildren(h('button', { class: 'go-btn green', id: 'btn-go-question', onclick: () => showQuestion() }, `▶ Ayo ${sebut}, jawab!`));
      await audio.speak(`Ayo, ${sebut}! Giliran kamu menjawab.`);
    }
  }

  async function markVerbal(ok) {
    if (G.locked) return;
    G.locked = true;
    await recordAnswer(ok, 1, null);
    feedback(ok);
    later(() => { G.locked = false; }, 300);
  }

  // ---------- soal ----------
  async function showQuestion() {
    const q = G.questions[G.qi];
    G.q = q; G.attempts = 0; G.locked = false;
    const s = useStage(); setMood('normal');
    audio.stopSpeak();
    if (G.current && cfg.mode === 'keduanya') s.append(h('div', { class: 'player-tag' }, h('span', { class: 'ava' }, G.current.avatar || '🙂'), G.current.nama_panggilan || G.current.nama_lengkap));
    const timerBar = cfg.timer ? h('div', { class: 'timer-bar' }, h('div', { style: { width: '100%' } })) : null;
    if (timerBar) s.append(timerBar);
    const speakQ = async () => { await audio.speak(speechText(q)); if (view.hasAudio) view.playAudio(); };
    const view = await renderQuestion(q, { onAnswer: (id, btn) => answer(id, btn), onSpeak: speakQ });
    s.append(view);
    updateProgress();
    if (timerBar) startTimer(timerBar.firstChild, cfg.timer);
    speakQ();
  }

  function startTimer(bar, secs) {
    stopTimer();
    let left = secs;
    timerIv = setInterval(() => {
      left--;
      bar.style.width = Math.max(0, left / secs * 100) + '%';
      if (left <= 5 && left > 0) audio.sfx('tick');
      if (left <= 0) { stopTimer(); timeUp(); }
    }, 1000);
  }
  function stopTimer() { clearInterval(timerIv); timerIv = null; }

  async function timeUp() {
    if (G.locked) return;
    G.locked = true;
    revealCorrect();
    await recordAnswer(false, G.attempts || 1, G.q.id);
    audio.sfx('salah'); setMood('semangat');
    feedback(false, '⏰ Waktu habis!', 'Jawabannya yang ini ya 😊');
  }

  function revealCorrect() {
    stage.querySelectorAll('.ans').forEach(b => {
      if (b.dataset.choice === G.q.jawaban_benar) b.classList.add('correct'); else b.classList.add('dim');
      b.disabled = true;
    });
  }

  async function answer(choiceId, btn) {
    if (G.locked || btn.disabled) return;
    G.attempts++;
    audio.stopSpeak();
    const ok = choiceId === G.q.jawaban_benar;
    if (ok) {
      G.locked = true; stopTimer();
      btn.classList.add('correct');
      stage.querySelectorAll('.ans').forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
      await recordAnswer(true, G.attempts, G.q.id);
      feedback(true);
      return;
    }
    btn.classList.add('wrong'); btn.disabled = true;
    audio.sfx('salah'); setMood('semangat');
    const sisa = cfg.retry + 1 - G.attempts;
    const enabledLeft = [...stage.querySelectorAll('.ans')].filter(b => !b.disabled).length;
    if (sisa > 0 && enabledLeft > 1) {
      audio.speak(pick(SEMANGAT));
      return;
    }
    G.locked = true; stopTimer();
    revealCorrect();
    await recordAnswer(false, G.attempts, G.q.id);
    later(() => feedback(false, 'Tidak apa-apa 😊', 'Jawaban yang benar sudah ditandai hijau.'), 700);
  }

  async function recordAnswer(benar, percobaan, questionId) {
    G.total++;
    if (benar) { G.benar++; if (G.current && cfg.mode !== 'soal') G.stars[G.current.id] = (G.stars[G.current.id] || 0) + 1; }
    try {
      await save('answers', {
        session_id: G.session.id, student_id: cfg.mode === 'soal' ? null : (G.current?.id || null),
        question_id: questionId, benar, percobaan, dijawab_pada: new Date().toISOString()
      });
    } catch (e) { console.error(e); }
    updateProgress();
  }

  function feedback(good, title, sub) {
    const nama = G.current && cfg.mode !== 'soal' ? (G.current.nama_panggilan || G.current.nama_lengkap) : '';
    const puji = pick(PUJIAN);
    if (good) {
      audio.sfx('benar'); confetti({ amount: 150 }); setMood('senang');
      later(() => audio.sfx('bintang'), 900);
      audio.speak(nama ? `${puji} ${nama} dapat bintang!` : `${puji} Jawabannya benar!`);
    } else if (!title) {
      setMood('semangat');
      if (cfg.mode === 'murid') audio.sfx('salah');
    }
    if (!good) later(() => audio.speak(cfg.mode === 'murid' ? `Tidak apa-apa, ${nama}. Tetap semangat!` : 'Tidak apa-apa. Jawabannya yang ini ya.'), 600);
    const last = cfg.mode !== 'murid' && G.qi + 1 >= G.questions.length;
    const btnNext = h('button', { class: 'go-btn green', id: 'btn-next', onclick: () => { if (cfg.mode !== 'murid') G.qi++; nextTurn(); } }, last ? '🏆 Lihat Juara' : 'Lanjut ▶');
    feedbackEl.replaceChildren(h('div', { class: 'feedback-card ' + (good ? 'fb-good' : 'fb-bad') },
      h('h2', good ? `${puji} ⭐` : (title || 'Tetap semangat! 💪')),
      h('p', { style: { fontSize: '1.3rem', margin: '6px 0 0' } }, good ? (nama ? `${nama} dapat 1 bintang!` : 'Semua dapat bintang!') : (sub || '')),
      btnNext));
    feedbackEl.style.display = '';
    // pada jawaban salah, beri kesempatan anak melihat jawaban yang benar dulu
    if (!good && cfg.mode !== 'murid') { feedbackEl.style.alignItems = 'end'; feedbackEl.style.paddingBottom = '2vh'; }
    else { feedbackEl.style.alignItems = ''; feedbackEl.style.paddingBottom = ''; }
  }
  function hideFeedback() { feedbackEl.style.display = 'none'; feedbackEl.replaceChildren(); }

  // ---------- akhir: juara ----------
  async function endGame() {
    if (!gameRunning) return;
    gameRunning = false;
    stopTimer(); hideFeedback(); audio.stopRoll();
    await save('game_sessions', { id: G.session.id, selesai: new Date().toISOString() });
    progressEl.style.display = 'none';
    const s = useStage(); setMood('juara');
    audio.stopMusic(); audio.sfx('juara');
    stopRain = confettiRain(4);
    const rows = G.players.filter(p => G.turns[p.id] > 0).sort((a, b) => (G.stars[b.id] - G.stars[a.id]) || (a.nama_panggilan || '').localeCompare(b.nama_panggilan || ''));
    const max = rows.length ? G.stars[rows[0].id] : 0;
    const juara = max > 0 ? rows.filter(p => G.stars[p.id] === max) : [];
    const namaJuara = juara.map(p => p.nama_panggilan || p.nama_lengkap);
    s.append(h('div', { class: 'trophy' }, '🏆'));
    if (cfg.mode === 'soal' || !rows.length) {
      s.append(h('div', { class: 'bubble' }, `Hore! Kalian menjawab benar ${G.benar} dari ${G.total} soal! 🎉`));
      later(() => audio.speak(`Hore! Kalian menjawab benar ${G.benar} dari ${G.total} soal. Hebat sekali!`), 1800);
    } else {
      s.append(h('div', { class: 'bubble', id: 'juara-text' }, juara.length ? `Juara hari ini: ${namaJuara.join(', ')}! 🎉` : 'Semua sudah berusaha, hebat! 🎉'));
      s.append(h('div', { class: 'board', style: { marginTop: '14px' } }, rows.map((p, i) => h('div', { class: 'board-row' },
        h('span', { style: { width: '30px' } }, juara.includes(p) ? '👑' : `${i + 1}.`), h('span', { class: 'ava' }, p.avatar || '🙂'),
        h('span', p.nama_panggilan || p.nama_lengkap), h('span', { class: 'stars' }, '⭐'.repeat(Math.min(10, G.stars[p.id])) || '–', G.stars[p.id] > 10 ? ` ×${G.stars[p.id]}` : '')))));
      later(() => audio.speak(juara.length ? `Juara hari ini adalah ${namaJuara.join(' dan ')}! Selamat! Semua anak hebat!` : 'Semua sudah berusaha. Kalian semua hebat!'), 1800);
    }
    s.append(h('div', { class: 'row', style: { justifyContent: 'center' } },
      h('button', { class: 'go-btn green', id: 'btn-again', onclick: () => { stopRain && stopRain(); showSetup(); } }, '🔁 Main Lagi'),
      h('button', { class: 'go-btn', style: { marginLeft: '12px', background: '#fff', color: 'var(--ink)', boxShadow: '0 8px 0 #ccc' }, onclick: () => exitPlay() }, '🏠 Selesai')));
  }

  // ---------- panel guru ----------
  let panel = null;
  function togglePanel() {
    if (panel) { panel.remove(); panel = null; return; }
    const range = (label, key) => h('label', { class: 'field' }, h('span', label),
      h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: settings[key], oninput: e => audio.setVolume(key, +e.target.value), onchange: async e => { settings = await setSettings({ [key]: +e.target.value }); } }));
    const inQuestion = gameRunning && G.q && stage.contains(stage.querySelector('.answers')) && !G.locked;
    panel = h('div', { class: 'control-panel', id: 'control-panel' },
      h('h3', '⚙️ Panel Guru'),
      range('🎵 Volume musik', 'volMusic'), range('🔔 Volume efek', 'volSfx'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.musicOn, onchange: async e => { settings = await setSettings({ musicOn: e.target.checked }); e.target.checked && gameRunning ? audio.startMusic() : audio.stopMusic(); } }), 'Musik latar'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.tts, onchange: async e => { settings = await setSettings({ tts: e.target.checked }); if (!e.target.checked) audio.stopSpeak(); } }), 'Bacakan soal (suara)'),
      gameRunning ? h('div', { class: 'stack', style: { marginTop: '10px' } },
        inQuestion ? h('div', { class: 'row' },
          h('button', { class: 'btn btn-success btn-sm', id: 'panel-mark-ok', onclick: () => { togglePanel(); manualMark(true); } }, '✅ Tandai benar'),
          h('button', { class: 'btn btn-danger btn-sm', id: 'panel-mark-no', onclick: () => { togglePanel(); manualMark(false); } }, '❌ Tandai salah')) : null,
        cfg.mode !== 'soal' ? h('button', { class: 'btn btn-sm btn-block', onclick: () => { togglePanel(); if (G.current && G.turns[G.current.id]) G.turns[G.current.id]--; showSpinner(); } }, '🎲 Acak ulang murid') : null,
        cfg.mode !== 'murid' ? h('button', { class: 'btn btn-sm btn-block', id: 'panel-skip', onclick: () => { togglePanel(); G.qi++; nextTurn(); } }, '⏭️ Lewati soal ini') : null,
        h('button', { class: 'btn btn-sm btn-block btn-warn', id: 'panel-finish', onclick: () => { togglePanel(); endGame(); } }, '🏁 Selesai & lihat juara')) : null,
      h('p', { class: 'subtle', style: { fontSize: '.8rem', marginBottom: 0 } }, 'Pintasan: Spasi = acak/lanjut · B = benar · S = salah · M = bisu'));
    root.append(panel);
  }
  function manualMark(ok) {
    if (!G.q || G.locked) return;
    G.locked = true; stopTimer(); audio.stopSpeak();
    revealCorrect();
    if (!ok) { audio.sfx('salah'); setMood('semangat'); }
    recordAnswer(ok, Math.max(1, G.attempts), G.q.id).then(() => feedback(ok, ok ? null : 'Tetap semangat! 💪', 'Jawaban yang benar sudah ditandai hijau.'));
  }

  // ---------- keluar ----------
  async function exitPlay() {
    if (auth.hasPin()) {
      const inp = h('input', { class: 'input', type: 'password', inputmode: 'numeric', maxLength: 4, placeholder: 'PIN guru', autocomplete: 'off', style: { fontSize: '1.6rem', textAlign: 'center', letterSpacing: '.4em' } });
      const err = h('p', { class: 'subtle', style: { color: 'var(--red)' } });
      const ok = await modal('Keluar dari Mode Main', h('div', h('p', 'Masukkan PIN guru:'), inp, err), [
        { label: 'Batal', value: false },
        { label: 'Keluar', class: 'btn-primary', value: true, onClick: async () => { if (!(await auth.checkPin(inp.value))) { err.textContent = 'PIN salah'; inp.value = ''; return false; } } }]);
      if (!ok) return;
    } else if (gameRunning) {
      const ok = await modal('Keluar?', h('p', 'Permainan sedang berjalan. Hasil yang sudah dijawab tetap tersimpan.'), [{ label: 'Lanjut main', value: false }, { label: 'Keluar', class: 'btn-primary', value: true }]);
      if (!ok) return;
    }
    if (gameRunning && G.session) { gameRunning = false; await save('game_sessions', { id: G.session.id, selesai: new Date().toISOString() }); }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
    location.hash = '#/';
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
    else document.documentElement.requestFullscreen?.().catch(() => { });
  }
  function tryFullscreen() {
    const de = document.documentElement; // layar penuh di <html> agar dialog & notifikasi tetap terlihat
    if (!document.fullscreenElement && window.innerWidth < 1400 && de.requestFullscreen) de.requestFullscreen().catch(() => { });
  }

  // ---------- pintasan keyboard ----------
  keyHandler = e => {
    if (document.querySelector('.modal-overlay') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      const b = feedbackEl.querySelector('#btn-next') || stage.querySelector('#btn-spin:not([disabled])') || stage.querySelector('#btn-go-question');
      if (b) { e.preventDefault(); b.click(); }
    } else if (k === 'b' && gameRunning) { cfg.mode === 'murid' ? stage.querySelector('#btn-mark-ok')?.click() : manualMark(true); }
    else if (k === 's' && gameRunning) { cfg.mode === 'murid' ? stage.querySelector('#btn-mark-no')?.click() : manualMark(false); }
    else if (k === 'm') muteBtn.click();
  };
  document.addEventListener('keydown', keyHandler);
  const beforeUnload = e => { if (gameRunning) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', beforeUnload);

  await showSetup();
  // fungsi untuk pengujian otomatis
  window.__play = { G, cfg, endGame: () => endGame() };

  // dipanggil router saat meninggalkan halaman
  return () => {
    gameRunning = false;
    timers.forEach(clearTimeout); timers.clear();
    stopTimer(); stopRain && stopRain();
    audio.stopRoll(); audio.stopMusic(); audio.stopSpeak();
    document.removeEventListener('keydown', keyHandler);
    window.removeEventListener('beforeunload', beforeUnload);
    delete window.__play;
  };
}
