// 程序化材質：全部在瀏覽器即時產生，不需要下載圖片
import * as THREE from 'three';

export const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296 * 1; };
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const grey = v => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };

function noise(g, n, amp, r) { // 疊加細緻顆粒
  const d = g.getImageData(0, 0, n, n), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const k = (r() - .5) * amp; p[i] += k; p[i + 1] += k; p[i + 2] += k; }
  g.putImageData(d, 0, 0);
}
function blotch(g, n, count, a, r) { // 大片深淺變化（接縫連續）
  for (let i = 0; i < count; i++) {
    const x = r() * n, y = r() * n, R = n * (.06 + r() * .2), dark = r() < .5;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + R < 0 || x + dx - R > n || y + dy + R < 0 || y + dy - R > n) continue;
      const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R);
      q.addColorStop(0, dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = q; g.fillRect(x + dx - R, y + dy - R, R * 2, R * 2);
    }
  }
}
function normalFrom(hc, strength) {
  const n = hc.width, s = hc.getContext('2d').getImageData(0, 0, n, n).data, [c, g] = cv(n), o = g.createImageData(n, n), p = o.data;
  const H = (x, y) => s[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    p[i] = (dx * l * .5 + .5) * 255; p[i + 1] = (dy * l * .5 + .5) * 255; p[i + 2] = (l * .5 + .5) * 255; p[i + 3] = 255;
  }
  g.putImageData(o, 0, 0); return c;
}
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function make(n, seed, draw, strength = 2) {
  const [c, g] = cv(n), [h, k] = cv(n); draw(g, k, n, mulberry(seed));
  return { map: tex(c, true), normalMap: strength ? tex(normalFrom(h, strength)) : null };
}
const fill = (g, n, v) => { g.fillStyle = grey(v); g.fillRect(0, 0, n, n); };

export const T = {
  brick: () => make(512, 3, (g, k, n, r) => {
    fill(g, n, 214); fill(k, n, 60); const rows = 24, cols = 8, h = n / rows, w = n / cols;
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const x = i * w + (j % 2 ? w / 2 : 0), v = 205 + r() * 50; g.fillStyle = grey(v); k.fillStyle = grey(170 + r() * 50);
      if (i === -1 && !(j % 2)) continue;
      const seedv = v; g.fillStyle = grey(seedv); g.fillRect(x + 1, j * h + 1, w - 2.5, h - 2.5); k.fillRect(x + 1, j * h + 1, w - 2.5, h - 2.5);
    }
    blotch(g, n, 14, .09, r); noise(g, n, 22, r);
  }, 1.6),
  stone: () => make(512, 5, (g, k, n, r) => {
    fill(g, n, 188); fill(k, n, 70); const rows = 8, h = n / rows;
    for (let j = 0; j < rows; j++) { let x = 0; const off = r() * 60; while (x < n) { let w = 60 + r() * 70; if (n - x - w < 50) w = n - x; const v = 205 + r() * 48; for (const o of [0, -n]) { g.fillStyle = grey(v); g.fillRect(x + off + o + 1.5, j * h + 1.5, w - 3, h - 3); k.fillStyle = grey(190); k.fillRect(x + off + o + 2, j * h + 2, w - 4, h - 4); } x += w; } }
    blotch(g, n, 30, .055, r); noise(g, n, 26, r); noise(k, n, 26, r);
  }, 1.5),
  cobble: () => make(512, 7, (g, k, n, r) => {
    fill(g, n, 118); fill(k, n, 20); const m = 16, s = n / m;
    for (let j = 0; j < m; j++) for (let i = 0; i <= m; i++) {
      const x = i * s + (j % 2 ? s / 2 : 0) - s / 2, y = j * s, v = 165 + r() * 80;
      g.fillStyle = grey(v); g.beginPath(); g.roundRect(x + 1.5, y + 1.5, s - 3, s - 3, 7); g.fill();
      const q = k.createRadialGradient(x + s / 2, y + s / 2, 2, x + s / 2, y + s / 2, s * .62); q.addColorStop(0, '#fff'); q.addColorStop(1, '#333'); k.fillStyle = q; k.beginPath(); k.roundRect(x + 1.5, y + 1.5, s - 3, s - 3, 7); k.fill();
    }
    blotch(g, n, 24, .05, r); noise(g, n, 24, r);
  }, 1.8),
  plaster: () => make(256, 9, (g, k, n, r) => { fill(g, n, 236); fill(k, n, 128); blotch(g, n, 26, .055, r); noise(g, n, 12, r); blotch(k, n, 60, .12, r); noise(k, n, 30, r); }, .7),
  tile: () => make(512, 11, (g, k, n, r) => {
    fill(g, n, 150); fill(k, n, 40); const m = 16, s = n / m;
    for (let j = 0; j < m; j++) for (let i = -1; i <= m; i++) {
      const x = i * s + (j % 2 ? s / 2 : 0), y = j * s, v = 190 + r() * 62; g.fillStyle = grey(v); g.beginPath(); g.roundRect(x + 1, y, s - 2, s - 3, [0, 0, 11, 11]); g.fill();
      const q = k.createLinearGradient(0, y, 0, y + s); q.addColorStop(0, '#555'); q.addColorStop(.9, '#eee'); k.fillStyle = q; k.beginPath(); k.roundRect(x + 1, y, s - 2, s - 3, [0, 0, 11, 11]); k.fill();
    }
    blotch(g, n, 30, .13, r); noise(g, n, 18, r);
  }, 2),
  wood: () => make(256, 13, (g, k, n, r) => {
    const m = 8, s = n / m; for (let i = 0; i < m; i++) { const v = 200 + r() * 45; g.fillStyle = grey(v); g.fillRect(i * s, 0, s, n); k.fillStyle = grey(190); k.fillRect(i * s, 0, s, n); for (let q = 0; q < 16; q++) { g.fillStyle = `rgba(0,0,0,${.03 + r() * .09})`; g.fillRect(i * s + r() * s, 0, 1 + r() * 1.6, n); } g.fillStyle = '#5a5a5a'; g.fillRect(i * s, 0, 1.6, n); k.fillStyle = '#222'; k.fillRect(i * s, 0, 2.4, n); }
    noise(g, n, 14, r);
  }, 1.4),
  grass: () => make(512, 15, (g, k, n, r) => {
    fill(g, n, 176); fill(k, n, 100); blotch(g, n, 60, .05, r);
    for (let i = 0; i < 9000; i++) { const x = r() * n, y = r() * n, l = 3 + r() * 8; g.strokeStyle = `rgba(${r() < .5 ? '255,255,230' : '20,30,10'},${.1 + r() * .22})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y - l); g.stroke(); }
    noise(k, n, 120, r);
  }, .9),
  sand: () => make(256, 17, (g, k, n, r) => { fill(g, n, 226); fill(k, n, 128); blotch(g, n, 26, .07, r); noise(g, n, 34, r); noise(k, n, 60, r); }, .8),
  leaf: () => { // 葉簇透明貼圖
    const n = 256, [c, g] = cv(n), r = mulberry(21); g.clearRect(0, 0, n, n);
    for (let i = 0; i < 620; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 116, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = 130 + r() * 125; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, 7.5, 4, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.stroke(); g.restore(); }
    return { map: tex(c, true) };
  },
  water: () => { // 可循環的波紋法線
    const n = 256, [h, g] = cv(n), d = g.createImageData(n, n), r = mulberry(33), W = [];
    for (let i = 0; i < 46; i++) { const f = 1 + Math.floor(r() * 13), a = Math.floor(r() * 27) - 13; W.push([f * (r() < .5 ? 1 : -1), a, r() * 6.283, 1 / (Math.hypot(f, a) ** 1.05)]); }
    let mx = 0; const v = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const w of W) s += Math.sin((w[0] * x + w[1] * y) / n * 6.28318 + w[2]) * w[3]; v[y * n + x] = s; mx = Math.max(mx, Math.abs(s)); }
    for (let i = 0; i < n * n; i++) { const q = (v[i] / mx * .5 + .5) * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = q; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); return tex(normalFrom(h, 5));
  },
};

/* 窗戶圖集 4×4：每格一種樣式。顏色圖＋發光圖（夜間亮燈） */
export const WIN = { dutch: 0, tall: 1, arch: 2, gothic: 3, french: 4, modern: 5, shutter: 6, small: 7, shop: 8, door: 9, rose: 10, georgian: 11, archdoor: 12, dormer: 13, stained: 14, curtain: 15 };
export function windowAtlas() {
  const S = 256, [c, g] = cv(S * 4), [e, k] = cv(S * 4), [m, q] = cv(S * 4), r = mulberry(77);
  k.fillStyle = '#000'; k.fillRect(0, 0, S * 4, S * 4); q.fillStyle = '#ff' + 'e0' + '00'; q.fillRect(0, 0, S * 4, S * 4);
  const cell = (i, frame, path, inner) => {
    const x = (i % 4) * S, y = Math.floor(i / 4) * S; g.save(); g.translate(x, y); k.save(); k.translate(x, y); q.save(); q.translate(x, y);
    g.beginPath(); g.rect(0, 0, S, S); g.clip(); k.beginPath(); k.rect(0, 0, S, S); k.clip();
    if (frame) { g.fillStyle = frame; g.fillRect(0, 0, S, S); }
    const glass = (px, py, pw, ph) => {
      const L = g.createLinearGradient(px, py, px + pw * .5, py + ph); L.addColorStop(0, '#6f8597'); L.addColorStop(.45, '#33424f'); L.addColorStop(1, '#1c252e'); g.fillStyle = L; g.fillRect(px, py, pw, ph);
      const E = k.createLinearGradient(px, py, px, py + ph); E.addColorStop(0, '#ffd58a'); E.addColorStop(1, '#c9853a'); k.fillStyle = E; k.fillRect(px, py, pw, ph);
      q.fillStyle = '#ff2030'; q.fillRect(px, py, pw, ph);
    };
    inner(glass, g, k); g.restore(); k.restore(); q.restore();
  };
  const bars = (g, col, w, xs, ys, x0 = 0, y0 = 0, x1 = S, y1 = S) => { g.fillStyle = col; xs.forEach(x => g.fillRect(x - w / 2, y0, w, y1 - y0)); ys.forEach(y => g.fillRect(x0, y - w / 2, x1 - x0, w)); };
  const both = (g, k, f) => { f(g); f(k, 1); };
  const grid = (i, frame, bar, xs, ys, pad = 16, bw = 8, curtain) => cell(i, frame, 0, (gl, g, k) => {
    gl(pad, pad, S - 2 * pad, S - 2 * pad);
    if (curtain) both(g, k, (c, l) => { c.fillStyle = l ? '#e8a860' : curtain; c.globalAlpha = .75; c.beginPath(); c.moveTo(pad, pad); c.lineTo(S * .4, pad); c.quadraticCurveTo(S * .3, S * .5, pad, S * .8); c.fill(); c.beginPath(); c.moveTo(S - pad, pad); c.lineTo(S * .6, pad); c.quadraticCurveTo(S * .7, S * .5, S - pad, S * .8); c.fill(); c.globalAlpha = 1; });
    bars(g, bar, bw, xs, ys, pad, pad, S - pad, S - pad); bars(k, '#000', bw, xs, ys, pad, pad, S - pad, S - pad);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(pad, pad, S - 2 * pad, S - 2 * pad);
  });
  grid(0, '#f4f1e8', '#f4f1e8', [92, 164], [78, 128, 178]); grid(1, '#efece2', '#efece2', [128], [70, 163], 18, 10, '#e9e4d6');
  const arched = (i, gothic, frame, colored) => cell(i, frame, 0, (gl, g, k) => {
    const p = c => { c.beginPath(); c.moveTo(24, S); if (gothic) { c.lineTo(24, 120); c.quadraticCurveTo(30, 40, 128, 8); c.quadraticCurveTo(226, 40, 232, 120); } else { c.lineTo(24, 122); c.arc(128, 122, 104, Math.PI, 0); } c.lineTo(232, S); c.closePath(); };
    g.save(); p(g); g.clip(); k.save(); p(k); k.clip(); gl(0, 0, S, S);
    if (colored) both(g, k, (c, l) => { const C = ['#b8322a', '#2453a0', '#d9a320', '#2f7d4d', '#6d3a86', '#3b88b8']; for (let y = 0; y < 16; y++) for (let x = 0; x < 13; x++) { c.fillStyle = C[Math.floor(r() * 6)]; c.globalAlpha = l ? .95 : .62; c.fillRect(24 + x * 16, y * 16, 15, 15); } c.globalAlpha = 1; });
    bars(g, frame, 9, [76, 128, 180], gothic ? [120, 190] : [122, 186]); bars(k, '#000', 9, [76, 128, 180], [120, 190]);
    if (gothic) both(g, k, (c, l) => { c.strokeStyle = l ? '#000' : frame; c.lineWidth = 8; for (const [x, y, R] of [[102, 92, 24], [154, 92, 24], [128, 52, 22]]) { c.beginPath(); c.arc(x, y, R, 0, 6.3); c.stroke(); } });
    g.restore(); k.restore(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 5; p(g); g.stroke();
  });
  arched(2, 0, '#d8cdb6'); arched(3, 1, '#b9ac95');
  grid(4, '#efe9da', '#f5f1e6', [74, 128, 182], [66, 126, 190], 22, 7, '#efe6d2');
  cell(5, '#30383f', 0, (gl, g, k) => { gl(4, 4, S - 8, S - 8); bars(g, '#222a30', 6, [128], [170]); bars(k, '#000', 6, [128], [170]); });
  cell(6, '#ffffff', 0, (gl, g, k) => { gl(72, 12, 112, 232); bars(g, '#f5f0e4', 9, [128], [84, 164], 72, 12, 184, 244); bars(k, '#000', 9, [128], [84, 164], 72, 12, 184, 244); g.strokeStyle = '#f5f0e4'; g.lineWidth = 10; g.strokeRect(72, 12, 112, 232); for (const x of [4, 190]) { g.fillStyle = '#7f97a0'; g.fillRect(x, 8, 62, 240); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 16; y < 240; y += 11) g.fillRect(x + 7, y, 48, 4); } });
  grid(7, '#5b4a38', '#e8e0cc', [128], [128], 26, 12);
  cell(8, '#2b2f33', 0, (gl, g, k) => { gl(10, 30, S - 20, 200); both(g, k, (c, l) => { for (let i = 0; i < 26; i++) { c.fillStyle = ['#d86b3d', '#e9c15a', '#8fb0a3', '#c94a4a', '#f1ead8', '#5b84b1'][Math.floor(r() * 6)]; c.globalAlpha = l ? .9 : .7; c.fillRect(20 + r() * 205, 120 + Math.floor(r() * 4) * 26, 8 + r() * 18, 6 + r() * 18); } c.globalAlpha = 1; }); bars(g, '#d9d2c0', 6, [90, 170], [100], 10, 30, S - 10, 230); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(30, 30); g.lineTo(110, 30); g.lineTo(40, 230); g.lineTo(10, 230); g.fill(); });
  cell(9, '#ffffff', 0, (gl, g) => { g.fillStyle = 'rgba(0,0,0,.16)'; for (const [x, y, w, h] of [[34, 96, 80, 66], [142, 96, 80, 66], [34, 178, 80, 64], [142, 178, 80, 64]]) g.fillRect(x, y, w, h); gl(34, 16, 188, 62); g.fillStyle = '#d9b04c'; g.beginPath(); g.arc(206, 170, 8, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 6; g.strokeRect(3, 3, S - 6, S); });
  cell(10, '#c3b59c', 0, (gl, g, k) => { // 玫瑰窗
    const C = ['#b8322a', '#2453a0', '#d9a320', '#2f7d4d', '#6d3a86', '#3b88b8'];
    g.fillStyle = '#222b36'; g.beginPath(); g.arc(128, 128, 118, 0, 6.3); g.fill();
    both(g, k, (c, l) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; for (const [R, s] of [[44, 9], [70, 13], [98, 17]]) { c.fillStyle = C[(i + (R > 60 ? 2 : 0) + (R > 80 ? 1 : 0)) % 6]; c.globalAlpha = l ? 1 : .85; c.beginPath(); c.ellipse(128 + Math.cos(a) * R, 128 + Math.sin(a) * R, 14, s, a, 0, 6.3); c.fill(); } } c.globalAlpha = 1; c.fillStyle = '#d9a320'; c.beginPath(); c.arc(128, 128, 20, 0, 6.3); c.fill(); });
    g.strokeStyle = '#d5c8ae'; g.lineWidth = 5; for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.283; g.beginPath(); g.moveTo(128 + Math.cos(a) * 24, 128 + Math.sin(a) * 24); g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke(); } g.lineWidth = 9; for (const R of [24, 118]) { g.beginPath(); g.arc(128, 128, R, 0, 6.3); g.stroke(); }
  });
  grid(11, '#f7f5ee', '#f7f5ee', [92, 164], [52, 90, 166, 206], 14, 6); bars(g, '#f7f5ee', 14, [], [S * 3 / 4 * 0 + 512 + 128], 768, 0, 1024, 0);
  cell(12, '#b7aa92', 0, (gl, g) => { g.fillStyle = '#4a3322'; g.beginPath(); g.moveTo(30, S); g.lineTo(30, 128); g.arc(128, 128, 98, Math.PI, 0); g.lineTo(226, S); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; for (let x = 46; x < 226; x += 18) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, S); g.stroke(); } g.lineWidth = 8; g.beginPath(); g.moveTo(128, 30); g.lineTo(128, S); g.stroke(); g.fillStyle = '#1b1510'; g.fillRect(34, 150, 60, 7); g.fillRect(162, 150, 60, 7); g.fillRect(34, 215, 60, 7); g.fillRect(162, 215, 60, 7); g.strokeStyle = '#8c7f68'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 104, Math.PI, 0); g.stroke(); });
  grid(13, '#ece7da', '#ece7da', [128], [100, 170], 30, 9); arched(14, 1, '#a89b84', 1); grid(15, '#e9e2d2', '#d9d0bc', [128], [128], 14, 7, '#f6efdf');
  const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e), rm = new THREE.CanvasTexture(m); map.colorSpace = em.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, em, rm };
}
