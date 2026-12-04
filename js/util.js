// Fungsi bantu umum: DOM, UUID, waktu, file, gambar, modal & toast.

// append/replaceChildren bawaan mengubah null menjadi teks "null".
// Supaya pola `kondisi ? elemen : null` aman dipakai, nilai kosong dibuang dulu.
for (const P of [Element.prototype, DocumentFragment.prototype]) {
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const orig = P[m];
    if (orig.__ceria) continue;
    const fn = function (...args) { return orig.apply(this, args.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false)); };
    fn.__ceria = true; P[m] = fn;
  }
}

export const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
      return (c === 'x' ? r : (r & 3) | 8).toString(16);
    }));

export const nowISO = () => new Date().toISOString();

/** Tanggal LOKAL perangkat (YYYY-MM-DD). Jangan pakai toISOString() untuk tanggal: itu UTC,
 *  sehingga di WIB/WITA/WIT sebelum pukul 07/08/09 pagi tanggalnya masih "kemarin". */
export function localDate(d = new Date()) {
  d = d instanceof Date ? d : new Date(d);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Membuat elemen DOM: h('button', {class:'btn', onclick}, 'Teks', anak...) */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs); attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);

/** Acak urutan array (Fisher–Yates, memakai crypto agar benar-benar acak). */
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function randInt(n) {
  if (n <= 1) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  let x;
  do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= limit);
  return x % n;
}
export const pick = arr => arr[randInt(arr.length)];

export function formatTanggal(iso, withTime = true) {
  if (!iso) return '-';
  const d = new Date(iso);
  const opt = { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) Object.assign(opt, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleString('id-ID', opt);
}

export function debounce(fn, ms = 300) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------- File ----------------
export function download(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const readText = file => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file);
});
export const blobToDataURL = blob => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob);
});
export async function dataURLToBlob(dataUrl) {
  const res = await fetch(dataUrl); return res.blob();
}

export function pickFile(accept) {
  return new Promise(resolve => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

/** Kompres gambar: sisi terpanjang maks `max`px, JPEG, usahakan <= maxBytes. */
export async function compressImage(file, max = 800, maxBytes = 300 * 1024) {
  const bmpUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = bmpUrl;
    });
    let scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    let quality = 0.85, blob;
    for (let attempt = 0; attempt < 8; attempt++) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
      if (blob.size <= maxBytes) break;
      if (quality > 0.5) quality -= 0.15; else scale *= 0.8;
    }
    return blob;
  } finally { URL.revokeObjectURL(bmpUrl); }
}

/** Parser CSV sederhana (mendukung tanda kutip, koma/titik koma). */
export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/)[0] || '';
  const sep = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ''));
}

export function toCSV(rows) {
  return '﻿' + rows.map(r => r.map(v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---------------- Toast & Modal ----------------
export function toast(msg, type = 'info', ms = 2800) {
  let wrap = $('#toasts');
  if (!wrap) { wrap = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(wrap); }
  const t = h('div', { class: `toast toast-${type}` }, msg);
  wrap.appendChild(t);
  setTimeout(() => { t.classList.add('hide'); setTimeout(() => t.remove(), 400); }, ms);
}

/** Modal umum. content: Node. buttons: [{label, class, value, onClick}] -> Promise nilai tombol */
export function modal(title, content, buttons = [{ label: 'Tutup', value: null }], opts = {}) {
  return new Promise(resolve => {
    const prevFocus = document.activeElement;
    const close = v => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(v);
    };
    const onKey = e => { if (e.key === 'Escape' && !opts.noEscape) close(null); };
    const footer = h('div', { class: 'modal-footer' }, buttons.map(b =>
      h('button', {
        class: 'btn ' + (b.class || ''), type: 'button',
        onclick: async () => {
          if (b.onClick) { const ok = await b.onClick(); if (ok === false) return; }
          close(b.value);
        }
      }, b.label)));
    const box = h('div', { class: 'modal ' + (opts.wide ? 'modal-wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-header' }, h('h2', title),
        h('button', { class: 'icon-btn', 'aria-label': 'Tutup', onclick: () => close(null) }, '✕')),
      h('div', { class: 'modal-body' }, content), footer);
    const overlay = h('div', { class: 'modal-overlay', onmousedown: e => { if (e.target === overlay && !opts.noEscape) close(null); } }, box);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey);
    setTimeout(() => (box.querySelector('input,select,textarea') || footer.lastChild)?.focus(), 30);
  });
}

export function confirmDialog(message, okLabel = 'Ya, hapus', danger = true) {
  return modal('Konfirmasi', h('p', message), [
    { label: 'Batal', value: false },
    { label: okLabel, class: danger ? 'btn-danger' : 'btn-primary', value: true }
  ]).then(v => !!v);
}

export function promptDialog(title, label, value = '', type = 'text') {
  const input = h('input', { class: 'input', type, value });
  const content = h('label', { class: 'field' }, h('span', label), input);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') content.closest('.modal').querySelector('.btn-primary').click(); });
  return modal(title, content, [
    { label: 'Batal', value: null },
    { label: 'Simpan', class: 'btn-primary', value: 'ok' }
  ]).then(v => v === 'ok' ? input.value : null);
}

export const AVATARS = ['🐶','🐱','🐰','🐻','🐼','🦁','🐯','🐸','🐵','🐨','🦊','🐷','🐮','🐔','🐧','🦄','🐙','🐢','🦋','🐝','🐞','🐳','🦒','🐘','🦓','🦉','🐬','🦕','🌻','⭐'];
export const WARNA = ['#FF6B6B','#FFA94D','#FFD43B','#69DB7C','#38D9A9','#4DABF7','#748FFC','#DA77F2','#F783AC','#A9E34B'];
export const IKON_KELAS = ['🌸','🌻','🌈','⭐','🍎','🦋','🐝','🚀','🎈','🌙','🐠','🌳'];
