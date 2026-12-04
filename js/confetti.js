// Confetti ringan berbasis canvas (tanpa library).
const COLORS = ['#FF6B6B', '#FFD43B', '#69DB7C', '#4DABF7', '#DA77F2', '#FF9F1C', '#F783AC'];
let canvas = null, ctx2d = null, parts = [], raf = null;

function ensure() {
  if (canvas && document.body.contains(canvas)) return;
  canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  ctx2d = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}
function resize() {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** Ledakan confetti. amount: jumlah partikel, origin: {x,y} 0..1 */
export function confetti({ amount = 120, origin = { x: 0.5, y: 0.6 }, spread = 1 } = {}) {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) amount = Math.min(amount, 25);
  ensure();
  const ox = origin.x * innerWidth, oy = origin.y * innerHeight;
  for (let i = 0; i < amount; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * spread;
    const sp = 6 + Math.random() * 10;
    parts.push({
      x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: COLORS[(Math.random() * COLORS.length) | 0], life: 0, max: 110 + Math.random() * 60, shape: Math.random() < 0.3 ? 'o' : 'r',
    });
  }
  if (!raf) raf = requestAnimationFrame(tick);
}
/** Hujan confetti dari atas (untuk juara). */
export function confettiRain(seconds = 3) {
  const end = Date.now() + seconds * 1000;
  const iv = setInterval(() => {
    if (Date.now() > end) return clearInterval(iv);
    confetti({ amount: 12, origin: { x: Math.random(), y: -0.05 }, spread: 0.6 });
  }, 120);
  return () => clearInterval(iv);
}
function tick() {
  ctx2d.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life < p.max && p.y < innerHeight + 40);
  for (const p of parts) {
    p.life++; p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    ctx2d.save(); ctx2d.globalAlpha = Math.max(0, 1 - p.life / p.max);
    ctx2d.translate(p.x, p.y); ctx2d.rotate(p.r); ctx2d.fillStyle = p.c;
    if (p.shape === 'o') { ctx2d.beginPath(); ctx2d.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx2d.fill(); }
    else ctx2d.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * 0.6);
    ctx2d.restore();
  }
  raf = parts.length ? requestAnimationFrame(tick) : (ctx2d.clearRect(0, 0, innerWidth, innerHeight), null);
}
