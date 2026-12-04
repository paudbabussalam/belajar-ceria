// Halaman masuk/daftar guru, mode tanpa akun, dan kunci PIN.
import { h, toast, modal } from '../util.js';
import { auth } from '../auth.js';
import * as sb from '../supabase.js';
import { mascotSVG } from '../mascot.js';

export function render(el) {
  let tab = 'masuk';
  const box = h('div', { class: 'auth-card card' });
  const draw = () => {
    const configured = sb.isConfigured();
    const err = h('p', { class: 'subtle', style: { color: 'var(--red)', minHeight: '1.2em', margin: '4px 0' }, role: 'alert' });
    const email = h('input', { class: 'input', type: 'email', name: 'email', autocomplete: 'email', required: true, placeholder: 'guru@sekolah.sch.id' });
    const pass = h('input', { class: 'input', type: 'password', name: 'password', autocomplete: tab === 'masuk' ? 'current-password' : 'new-password', required: true, minLength: 6 });
    const nama = h('input', { class: 'input', name: 'nama', required: true, placeholder: 'Bu Ani' });
    const sekolah = h('input', { class: 'input', name: 'sekolah', placeholder: 'TK Ceria' });
    const submit = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' }, tab === 'masuk' ? 'Masuk' : 'Daftar');

    const form = h('form', {
      onsubmit: async e => {
        e.preventDefault();
        err.textContent = '';
        if (!navigator.onLine) { err.textContent = 'Perlu internet untuk masuk pertama kali. Atau pakai mode tanpa akun.'; return; }
        submit.disabled = true; submit.textContent = 'Tunggu sebentar…';
        try {
          if (tab === 'masuk') await auth.login(email.value.trim(), pass.value);
          else {
            const r = await auth.register(email.value.trim(), pass.value, nama.value.trim(), sekolah.value.trim());
            if (r.needConfirm) {
              await modal('Cek email Anda 📧', h('p', 'Kami sudah mengirim tautan konfirmasi ke ', h('b', email.value), '. Klik tautan itu, lalu kembali ke sini dan masuk.'));
              tab = 'masuk'; draw();
            }
          }
        } catch (ex) {
          err.textContent = ex.message;
        } finally { submit.disabled = false; submit.textContent = tab === 'masuk' ? 'Masuk' : 'Daftar'; }
      }
    },
      tab === 'daftar' ? [
        h('label', { class: 'field' }, h('span', 'Nama guru'), nama),
        h('label', { class: 'field' }, h('span', 'Nama sekolah ', h('small', '(opsional)')), sekolah),
      ] : null,
      h('label', { class: 'field' }, h('span', 'Email'), email),
      h('label', { class: 'field' }, h('span', 'Kata sandi ', tab === 'daftar' ? h('small', '(minimal 6 karakter)') : null), pass),
      err, submit);

    box.replaceChildren(...[
      h('div', { html: mascotSVG('senang', 120) }),
      h('h1', 'Ceria Belajar'),
      h('p', { class: 'subtle' }, 'Game tanya-jawab seru untuk anak PAUD'),
      configured ? [
        h('div', { class: 'tabs', style: { justifyContent: 'center' } },
          h('button', { class: tab === 'masuk' ? 'active' : '', type: 'button', onclick: () => { tab = 'masuk'; draw(); } }, 'Masuk'),
          h('button', { class: tab === 'daftar' ? 'active' : '', type: 'button', onclick: () => { tab = 'daftar'; draw(); } }, 'Daftar Guru Baru')),
        form,
      ] : h('div', { class: 'card', style: { background: '#FFF8E7', textAlign: 'left' } },
        h('b', '☁️ Penyimpanan online belum diatur'),
        h('p', { class: 'subtle', style: { margin: '6px 0 10px' } }, 'Masukkan alamat & kunci Supabase supaya data tersimpan online dan bisa dipakai di beberapa perangkat. Bisa juga langsung pakai tanpa akun.'),
        h('button', { class: 'btn btn-primary btn-block', onclick: () => configDialog().then(ok => ok && draw()) }, 'Atur Koneksi Supabase')),
      h('div', { class: 'divider' }, 'atau'),
      h('button', { class: 'btn btn-block', onclick: () => auth.useLocalMode() }, '📴 Pakai tanpa akun (data hanya di perangkat ini)'),
      // Tautan hanya muncul jika koneksi diatur manual di perangkat ini. Jika koneksi dipasang
      // dari pusat (config.js / GitHub Secrets), tautan disembunyikan; admin tetap bisa
      // mengubahnya lewat menu Pengaturan di dalam aplikasi.
      configured && sb.getConfig().fromSettings ? h('p', { style: { marginTop: '14px' } }, h('a', { href: '#', onclick: e => { e.preventDefault(); configDialog().then(ok => ok && draw()); } }, 'Ubah koneksi Supabase')) : null,
    ].flat(Infinity).filter(Boolean));
    setTimeout(() => { // fokus otomatis hanya jika pengguna belum mengetik di kolom lain
      const a = document.activeElement;
      if (!a || a === document.body || a.tagName === 'BUTTON') (tab === 'daftar' ? nama : email).focus?.();
    }, 50);
  };
  draw();
  el.append(h('div', { class: 'auth-wrap' }, box));
}

/** Dialog pengaturan URL & anon key Supabase. Dipakai juga di halaman Pengaturan. */
export async function configDialog() {
  const cfg = sb.getConfig();
  const url = h('input', { class: 'input', value: cfg.url, placeholder: 'https://xxxx.supabase.co' });
  const key = h('textarea', { class: 'input', rows: 3, placeholder: 'sb_publishable_... (atau anon key lama eyJhbGciOi...)' }, cfg.key);
  const info = h('p', { class: 'subtle' });
  const content = h('div',
    h('p', { class: 'subtle' }, 'Ambil dari Supabase: Project Settings → API Keys. Salin Project URL dan Publishable key (bukan Secret key!).'),
    h('label', { class: 'field' }, h('span', 'Project URL'), url),
    h('label', { class: 'field' }, h('span', 'Publishable key'), key), info);
  const r = await modal('Koneksi Supabase', content, [
    { label: 'Hapus', value: 'clear' },
    { label: 'Batal', value: null },
    {
      label: 'Simpan', class: 'btn-primary', value: 'save', onClick: async () => {
        if (!/^https:\/\/.+/.test(url.value.trim()) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url.value.trim())) {
          info.textContent = 'URL harus diawali https://'; return false;
        }
        if (key.value.trim().length < 20) { info.textContent = 'Kunci sepertinya belum lengkap.'; return false; }
        if (/^sb_secret_/.test(key.value.trim()) || /service_role/.test(atobSafe(key.value.trim().split('.')[1]))) { info.textContent = '⛔ Itu SECRET key / service_role. Jangan dipakai di aplikasi! Gunakan Publishable key.'; return false; }
        const old = sb.getConfig();
        sb.setConfig(url.value, key.value);
        if (navigator.onLine) {
          info.textContent = 'Mengecek koneksi…';
          const ok = await sb.ping();
          if (!ok) {
            info.textContent = '⚠️ Server tidak bisa dihubungi. Periksa URL/key.';
            if (old.fromSettings) sb.setConfig(old.url, old.key); else sb.setConfig('');
            return false;
          }
        }
        toast('Koneksi Supabase disimpan', 'success');
      }
    },
  ]);
  if (r === 'clear') { sb.setConfig(''); toast('Pengaturan koneksi dihapus'); return true; }
  return r === 'save';
}

const atobSafe = s => { try { return atob((s || '').replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } };

/** Layar kunci PIN (mencegah anak membuka halaman guru). */
export function renderPinLock(el, onUnlock) {
  let pin = '';
  const dots = h('div', { class: 'pin-dots' }, [0, 1, 2, 3].map(() => h('span')));
  const card = h('div', { class: 'auth-card card' });
  const refresh = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const press = async k => {
    if (k === '⌫') pin = pin.slice(0, -1);
    else if (pin.length < 4) pin += k;
    refresh();
    if (pin.length === 4) {
      if (await auth.checkPin(pin)) { auth.unlock(); onUnlock(); }
      else { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); pin = ''; setTimeout(refresh, 300); }
    }
  };
  const onKey = e => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('⌫'); };
  document.addEventListener('keydown', onKey);
  const done = onUnlock; onUnlock = () => { document.removeEventListener('keydown', onKey); done(); };
  card.append(
    h('div', { html: mascotSVG('normal', 100) }),
    h('h2', 'Masukkan PIN Guru'), dots,
    h('div', { class: 'pin-pad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k =>
      k ? h('button', { type: 'button', 'aria-label': k === '⌫' ? 'hapus' : k, onclick: () => press(k) }, k) : h('span'))),
    h('p', { style: { marginTop: '16px' } }, h('a', {
      href: '#', onclick: async e => {
        e.preventDefault();
        if (auth.user) {
          const ok = await modal('Lupa PIN?', h('p', 'Keluar lalu masuk lagi dengan email & kata sandi untuk mengatur ulang PIN. Butuh internet.'),
            [{ label: 'Batal', value: false }, { label: 'Keluar & masuk ulang', class: 'btn-primary', value: true }]);
          if (ok) { document.removeEventListener('keydown', onKey); await auth.setPin(''); await auth.logout(); }
        } else {
          const inp = h('input', { class: 'input', placeholder: 'ketik: HAPUS PIN' });
          const ok = await modal('Lupa PIN?', h('div', h('p', 'Ketik HAPUS PIN untuk menghapus PIN. Data tidak akan hilang.'), inp),
            [{ label: 'Batal', value: false }, { label: 'Hapus PIN', class: 'btn-danger', value: true }]);
          if (ok && inp.value.trim().toUpperCase() === 'HAPUS PIN') { await auth.setPin(''); auth.unlock(); onUnlock(); }
        }
      }
    }, 'Lupa PIN?')));
  el.append(h('div', { class: 'auth-wrap' }, card));
}
