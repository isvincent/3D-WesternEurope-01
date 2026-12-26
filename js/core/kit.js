// 建模工具組：把同材質的幾何合併成少量繪製呼叫，讓內建顯示晶片也能順跑
import * as THREE from 'three';
import { T, WIN, windowAtlas, mulberry } from './textures.js';

/* ───────── 共用材質 ───────── */
export const MAT = {}; export const env = { night: 0, wind: 1, t: 0 };
const SCALE = { brick: 2.4, stone: 3.2, cobble: 3.2, plaster: 4, tile: 3, slate: 2.6, wood: 1.6, grass: 7, sand: 4, thatch: 1.6 };
let atlas;
export function initMaterials() {
  const S = (name, o = {}, t) => { MAT[name] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0, ...o, ...(t || {}) }); MAT[name].name = name; if (t?.normalMap) MAT[name].normalScale = new THREE.Vector2(.8, .8); };
  S('plain'); S('soft', { roughness: 1 }); S('gloss', { roughness: .28 }); S('metal', { roughness: .32, metalness: .92 }); S('gold', { roughness: .24, metalness: 1 }); S('mirror', { roughness: .05, metalness: 1 });
  S('glass', { roughness: .06, metalness: .75 });
  for (const k of ['brick', 'stone', 'cobble', 'plaster', 'wood', 'grass', 'sand']) S(k, {}, T[k]());
  const tl = T.tile(); S('tile', { roughness: .8 }, tl); S('slate', { roughness: .55 }, tl); S('thatch', { roughness: 1 }, { map: MAT.wood.map, normalMap: MAT.wood.normalMap });
  S('leaf', { alphaTest: .45, side: THREE.DoubleSide, roughness: .8 }, T.leaf());
  S('clear', { transparent: true, opacity: .17, roughness: .04, metalness: .2, depthWrite: false, side: THREE.DoubleSide });
  S('cloth', { side: THREE.DoubleSide, roughness: .95 });
  atlas = windowAtlas();
  for (const n of ['win', 'winD']) MAT[n] = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas.map, emissiveMap: n === 'win' ? atlas.em : null, emissive: n === 'win' ? 0xffffff : 0, emissiveIntensity: 0, roughnessMap: atlas.rm, metalnessMap: null, roughness: 1, metalness: .1 });
  MAT.dial = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe6b8, emissiveIntensity: 0, roughness: .5 });
  MAT.lamp = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: .4 });
  MAT.wNormal = T.water();
  for (const n of ['leaf', 'cloth']) sway(MAT[n], n);
}
function sway(m, kind) { // 樹葉與旗幟隨風擺動
  m.onBeforeCompile = s => { s.uniforms.uT = SW; s.uniforms.uW = SWW; s.vertexShader = 'uniform float uT;uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph=position.x*.35+position.z*.28; transformed.x+=sin(uT*1.7+ph+position.y*.4)*.05*uW; transformed.z+=cos(uT*1.3+ph*1.3)*.04*uW;`); };
  m.customProgramCacheKey = () => 'sway' + kind;
}
export const SW = { value: 0 }, SWW = { value: 1 };
export function setNight(n) { env.night = n; MAT.win.emissiveIntensity = n * 1.5; MAT.lamp.emissiveIntensity = .05 + n * 3.2; MAT.dial.emissiveIntensity = n * .62; }

/* ───────── 批次合併 ───────── */
class Buf { constructor() { this.n = 0; this.cap = 4096; this.p = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 3); this.u = new Float32Array(this.cap * 2); this.c = new Float32Array(this.cap * 3); }
  need(k) { if (this.n + k <= this.cap) return; while (this.n + k > this.cap) this.cap *= 2; for (const [f, s] of [['p', 3], ['N', 3], ['u', 2], ['c', 3]]) { const a = new Float32Array(this.cap * s); a.set(this[f]); this[f] = a; } }
  geo() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, n * 3), 3)); return g; } }

const cache = new Map();
const tpl = (key, f) => { let g = cache.get(key); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); cache.set(key, g); } return g; };
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const colorOf = c => _c.set(c);

export class Kit {
  constructor(stage, group) { this.stage = stage; this.group = group; this.b = {}; this.M = new THREE.Matrix4(); this.r = stage.r; }
  /* 在局部座標系內建模 */
  at(x, y, z, ry, fn, s = 1) { const o = this.M; _q.setFromEuler(_e.set(0, ry || 0, 0)); this.M = o.clone().multiply(_m.compose(_p.set(x, y, z), _q, _s.set(s, s, s))); fn(this); this.M = o; _s.set(1, 1, 1); return this; }
  tilt(x, y, z, rx, ry, rz, fn) { const o = this.M; _q.setFromEuler(_e.set(rx, ry, rz)); this.M = o.clone().multiply(_m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1))); fn(this); this.M = o; return this; }
  buf(mat) { return this.b[mat] || (this.b[mat] = new Buf()); }
  put(geo, mat, color, sx = 1, sy = 1, sz = 1, ox = 0, oy = 0, oz = 0, ao = 0, keepUV = false) {
    const b = this.buf(mat), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, n = P.count, e = this.M.elements; b.need(n);
    colorOf(color); const R = _c.r, G = _c.g, B = _c.b, us = 1 / (SCALE[mat] || 1), H = sy;
    for (let i = 0, j = b.n; i < n; i++, j++) {
      const x = P.getX(i) * sx + ox, y = P.getY(i) * sy + oy, z = P.getZ(i) * sz + oz; let nx = N.getX(i) / sx, ny = N.getY(i) / sy, nz = N.getZ(i) / sz, l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
      b.p[j * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; b.p[j * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; b.p[j * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      let X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz; l = 1 / Math.hypot(X, Y, Z); b.N[j * 3] = X * l; b.N[j * 3 + 1] = Y * l; b.N[j * 3 + 2] = Z * l;
      if (keepUV) { b.u[j * 2] = U.getX(i); b.u[j * 2 + 1] = U.getY(i); }
      else { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); if (ay > ax && ay > az) { b.u[j * 2] = x * us; b.u[j * 2 + 1] = z * us; } else if (ax > az) { b.u[j * 2] = z * us; b.u[j * 2 + 1] = y * us; } else { b.u[j * 2] = x * us; b.u[j * 2 + 1] = y * us; } }
      const k = ao ? 1 - ao * Math.max(0, 1 - (y - oy) / H) : 1; b.c[j * 3] = R * k; b.c[j * 3 + 1] = G * k; b.c[j * 3 + 2] = B * k;
    }
    b.n += n; return this;
  }
  build(shadow = true) {
    const out = []; for (const k in this.b) { const b = this.b[k]; if (!b.n) continue; const m = new THREE.Mesh(b.geo(), k === 'sign' ? this.stage.signMat() : MAT[k]); m.castShadow = shadow && !['clear', 'grass', 'sand', 'win', 'winD', 'sign', 'cobble'].includes(k); m.receiveShadow = k !== 'clear'; m.matrixAutoUpdate = false; this.group.add(m); out.push(m); if (k === 'clear') m.renderOrder = 2; } this.b = {}; return out;
  }
  /* ───── 基本形體：y 為底面高度 ───── */
  box(w, h, d, x, y, z, c, m = 'plain', ao = h > 2 ? .2 : 0) { return this.put(tpl('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)), m, c, w, h, d, x, y, z, ao); }
  rbox(w, h, d, x, y, z, ry, c, m = 'plain') { return this.at(x, y, z, ry, k => k.box(w, h, d, 0, 0, 0, c, m)); }
  cyl(rt, rb, h, x, y, z, c, m = 'plain', seg = 14, open = false) { const R = Math.max(rt, rb); return this.put(tpl(`cy${(rt / R).toFixed(3)}_${(rb / R).toFixed(3)}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt / R, rb / R, 1, seg, 1, open).translate(0, .5, 0)), m, c, R, h, R, x, y, z); }
  cone(r, h, x, y, z, c, m = 'plain', seg = 12) { return this.cyl(0, r, h, x, y, z, c, m, seg); }
  sph(r, x, y, z, c, m = 'plain', sy = 1, seg = 14) { return this.put(tpl('sp' + seg, () => new THREE.SphereGeometry(1, seg, Math.ceil(seg * .7))), m, c, r, r * sy, r, x, y, z); }
  hemi(r, x, y, z, c, m = 'plain', sy = 1, seg = 20) { return this.put(tpl('he' + seg, () => new THREE.SphereGeometry(1, seg, 9, 0, 6.2832, 0, Math.PI / 2)), m, c, r, r * sy, r, x, y, z); }
  tor(R, r, x, y, z, c, m = 'plain', rx = 0, ry = 0, arc = 6.2832, seg = 28) { const g = tpl(`to${(r / R).toFixed(3)}_${arc.toFixed(2)}_${seg}`, () => new THREE.TorusGeometry(1, r / R, 7, seg, arc)); return this.tilt(x, y, z, rx, ry, 0, k => k.put(g, m, c, R, R, R)); }
  /* 三角柱屋頂：脊線沿 z */
  prism(w, h, d, x, y, z, c, m = 'tile') { return this.put(tpl('pr', () => { const s = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }), m, c, w, h, d, x, y, z); }
  /* 四坡屋頂；t 為頂部平台比例 */
  hip(w, h, d, x, y, z, c, m = 'slate', tx = 0, tz = 0) {
    return this.put(tpl(`hp${tx}_${tz}`, () => { const a = [[-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5]], b = [[-tx / 2, 1, tz / 2], [tx / 2, 1, tz / 2], [tx / 2, 1, -tz / 2], [-tx / 2, 1, -tz / 2]], v = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; v.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]); } v.push(...b[0], ...b[1], ...b[2], ...b[0], ...b[2], ...b[3]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (!isFinite(N.getX(i)) || Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) < .1) N.setXYZ(i, 0, 1, 0); return g; }), m, c, w, h, d, x, y, z);
  }
  /* 依輪廓擠出：pts 為 [x,y]，厚度沿 z */
  ext(pts, d, x, y, z, c, m = 'plain', holes) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); (holes || []).forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2); return this.put(g.index ? g.toNonIndexed() : g, m, c, 1, 1, 1, x, y, z); }
  /* 水平多邊形板：pts 為 [x,z] */
  slab(pts, h, y, c, m = 'plain') { return this.tilt(0, y, 0, Math.PI / 2, 0, 0, k => k.ext(pts, h, 0, 0, h / 2, c, m)); }
  lathe(pts, x, y, z, c, m = 'plain', seg = 20) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(.0001, p[0]), p[1])), seg).toNonIndexed(); return this.put(g, m, c, 1, 1, 1, x, y, z); }
  tube(pts, r, c, m = 'plain', seg, rs = 6, closed = false) { const cu = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal'); return this.put(new THREE.TubeGeometry(cu, seg || pts.length * 5, r, rs, closed).toNonIndexed(), m, c); }
  bar(a, b, r, c, m = 'plain', seg = 5) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), o = this.M; _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.M = o.clone().multiply(new THREE.Matrix4().compose(A, _q, new THREE.Vector3(1, 1, 1))); this.cyl(r, r, L, 0, 0, 0, c, m, seg); this.M = o; return this; }
  beam(a, b, w, c, m = 'wood') { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), o = this.M; _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.M = o.clone().multiply(new THREE.Matrix4().compose(A, _q, new THREE.Vector3(1, 1, 1))); this.box(w, L, w, 0, 0, 0, c, m, 0); this.M = o; return this; }
  /* 圖集貼片（面向 +z） */
  quad(w, h, x, y, z, uv, c = '#fff', m = 'winD', ry = 0) { const g = new THREE.PlaneGeometry(1, 1).toNonIndexed(), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, uv[0] + U.getX(i) * uv[2], uv[1] + U.getY(i) * uv[3]); g.translate(0, .5, 0); return ry ? this.at(x, y, z, ry, k => k.put(g, m, c, w, h, 1, 0, 0, 0, 0, true)) : this.put(g, m, c, w, h, 1, x, y, z, 0, true); }
  win(style, w, h, x, y, z, c = '#fff', ry = 0, lit) { const i = WIN[style], e = .002, u = (i % 4) / 4 + e, v = 1 - (Math.floor(i / 4) + 1) / 4 + e; const L = lit ?? (this.r() < .62); return this.quad(w, h, x, y, z, [u, v, .25 - 2 * e, .25 - 2 * e], c, L && style !== 'door' && style !== 'archdoor' ? 'win' : 'winD', ry); }
  /* 牆面開窗格（面向 +z，中心在 x） */
  wins(style, cols, rows, W, H, x, y, z, o = {}) { const { fw = .52, fh = .6, sill = '#ddd5c4', c = '#fff', lintel, skip } = o, cw = W / cols, ch = H / rows; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (skip && skip(i, j)) continue; const X = x - W / 2 + cw * (i + .5), Y = y + ch * j + ch * (1 - fh) * .5; this.win(style, cw * fw, ch * fh, X, Y, z + .04, c); if (sill) this.box(cw * fw * 1.18, .1, .2, X, Y - .1, z + .08, sill); if (lintel) this.box(cw * fw * 1.2, .16, .16, X, Y + ch * fh, z + .07, lintel); } return this; }
  /* 四面都開窗的方體 */
  block(w, h, d, x, y, z, c, m, o = {}) { this.box(w, h, d, x, y, z, c, m); const f = o.floors || Math.max(1, Math.round(h / 3.4)), p = o.per || 3; if (o.style !== null) for (const [a, L, D] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) { if (o.sides && !o.sides.includes(a)) continue; this.at(x, y, z, a, k => k.wins(o.style || 'dutch', Math.max(1, Math.round(L / p)), f, L * .94, h * .94, 0, h * .03, D / 2, o)); } if (o.cornice !== 0) this.box(w + .5, .35, d + .5, x, y + h - .1, z, o.cornice || '#e6dfd0'); return this; }

  /* ───── 荷比山牆屋 ───── */
  house(o) {
    const { x = 0, z = 0, ry = 0, w = 6, d = 9, h = 11, c = '#7d5043', m = 'brick', gable = 'step', roof = '#7a4a3c', rm = 'tile', trim = '#ece6d8', win = 'dutch', cols = 3, floors, shop, door = '#1f3b2e', back = 1, gh } = o, f = floors || Math.round(h / 3.1), G = gh || w * .78;
    return this.at(x, 0, z, ry, k => {
      k.box(w, h, d, 0, 0, 0, c, m); k.box(w + .1, .7, d + .06, 0, 0, 0, '#6f6a62', 'stone', 0);
      const fr = d / 2, half = w / 2; let P;
      if (gable === 'step') { P = [[-half, 0]]; const n = 5; for (let i = 0; i < n; i++) { const X = half * (1 - i / n), Y = G * (i + 1) / n; P.push([-X, Y], [-(half * (1 - (i + 1) / n)) - (i === n - 1 ? half * .1 : 0), Y]); } const R = P.slice().reverse().map(p => [-p[0], p[1]]); P = P.concat(R); }
      else if (gable === 'bell') { P = [[-half, 0], [-half, G * .12]]; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([-half * (.92 - .55 * Math.sin(t * 1.57)), G * (.15 + .65 * t)]); } P.push([-half * .37, G * .86], [-half * .2, G], [0, G * 1.08]); P = P.concat(P.slice(0, -1).reverse().map(p => [-p[0], p[1]])); }
      else if (gable === 'neck') { P = [[-half, 0], [-half, G * .1], [-half * .42, G * .2], [-half * .42, G * .86], [-half * .5, G * .86], [-half * .5, G * .93], [0, G * 1.12], [half * .5, G * .93], [half * .5, G * .86], [half * .42, G * .86], [half * .42, G * .2], [half, G * .1], [half, 0]]; }
      else if (gable === 'cornice') { P = [[-half, 0], [half, 0], [half, 1.1], [-half, 1.1]]; }
      else P = [[-half, 0], [half, 0], [0, G]];
      k.ext(P, .45, 0, h, fr - .22, c, m);
      if (gable === 'cornice') { k.box(w + .5, .35, 1, 0, h + 1, fr - .1, trim); for (let i = 0; i < 6; i++) k.box(.18, .5, .5, -half + .5 + i * (w - 1) / 5, h + .55, fr + .15, trim); k.hip(w, G * .6, d, 0, h, -.2, roof, rm, .5, .6); }
      else { k.prism(w * 1.02, G * .9, d - .4, 0, h, -.2, roof, rm); if (gable === 'step') for (let i = 1; i <= 5; i++) { const X = half * (1 - (i - 1) / 5) - half * .1; for (const s of [-1, 1]) k.box(half * .24, .14, .62, s * X, h + G * i / 5, fr - .22, trim); } if (gable === 'neck' || gable === 'bell') { k.box(w * .5, .2, .7, 0, h + G * .9, fr - .2, trim); k.tilt(-half * .7, h + G * .3, fr, 0, 0, .5, q => q.sph(.27, 0, 0, 0, trim, 'plain', 1.5, 8)); k.tilt(half * .7, h + G * .3, fr, 0, 0, -.5, q => q.sph(.27, 0, 0, 0, trim, 'plain', 1.5, 8)); } k.win('small', w * .2, w * .26, 0, h + G * .3, fr + .03); k.bar([0, h + G * .72, fr], [0, h + G * .72, fr + .9], .07, '#3a2c20'); }
      const base = 3.3, H = h - base; k.wins(win, cols, f - 1, w * .92, H * .97, 0, base, fr, { fw: .56, fh: .66, sill: trim, lintel: trim });
      if (shop) { k.win('shop', w * .6, 2.3, -w * .14, .5, fr + .05); k.box(w * .94, .5, .25, 0, 2.95, fr + .1, shop); k.tilt(-w * .14, 2.85, fr + .1, .9, 0, 0, q => q.box(w * .64, 1.25, .05, 0, 0, 0, shop, 'cloth', 0)); k.win('door', 1.1, 2.3, w * .32, .3, fr + .05, door); }
      else { k.win(win, w * .22, 1.7, -w * .3, 1, fr + .04); k.win(win, w * .22, 1.7, w * .3, 1, fr + .04); k.win('door', 1.2, 2.5, 0, .35, fr + .05, door); k.box(1.7, .18, .9, 0, .18, fr + .4, '#77726a', 'stone'); k.box(1.9, .2, .35, 0, 2.95, fr + .12, trim); }
      if (back) { k.at(0, 0, 0, Math.PI, q => q.wins(win, 2, f, w * .9, h, 0, .6, fr, { sill: null })); }
      k.box(.8, 1.7, .8, w * .28, h + G * .45, -d * .25, '#7a4434', 'brick'); k.cyl(.14, .16, .5, w * .28, h + G * .45 + 1.7, -d * .25, '#8d4b34');
    });
  }
  /* ───── 亞爾薩斯木構屋 ───── */
  timber(o) {
    const { x = 0, z = 0, ry = 0, w = 7, d = 8, floors = 3, c = '#e7c98c', beam = '#4a3020', roof = '#9a4a33', shop, flowers = '#d6304a', fh = 2.9, base = '#d9cdb6' } = o;
    return this.at(x, 0, z, ry, k => {
      k.box(w, fh, d, 0, 0, 0, base, 'stone'); k.win('archdoor', 1.5, 2.3, -w * .26, .05, d / 2 + .04); if (shop) { k.win('shop', w * .42, 1.8, w * .18, .6, d / 2 + .04); k.tilt(w * .18, 2.6, d / 2 + .05, .9, 0, 0, q => q.box(w * .46, 1.1, .05, 0, 0, 0, shop, 'cloth', 0)); } else k.wins('shutter', 2, 1, w * .5, 2, w * .2, .4, d / 2, { fw: .75, fh: .75 });
      let W = w, D = d, y = fh;
      for (let f = 1; f < floors; f++) {
        W += .55; D += .55; k.box(W, fh, D, 0, y, 0, c, 'plaster'); const b = .2;
        for (const [a, L, E] of [[0, W, D], [Math.PI, W, D], [Math.PI / 2, D, W], [-Math.PI / 2, D, W]]) k.at(0, y, 0, a, q => {
          const n = Math.max(2, Math.round(L / 1.9)), s = L / n, Z = E / 2 + .03; for (const Y of [0, fh * .3, fh - b]) q.box(L + .1, b, .14, 0, Y, Z, beam, 'wood', 0);
          for (let i = 0; i <= n; i++) q.box(b, fh, .15, -L / 2 + i * s, 0, Z, beam, 'wood', 0);
          for (let i = 0; i < n; i++) { const X = -L / 2 + (i + .5) * s; if ((i + f) % 2 === 0 || n < 3) { q.win('shutter', s * .82, fh * .52, X, fh * .36, Z + .06, '#fff'); if (a === 0 || Math.abs(a) < 2) { q.box(s * .7, .22, .3, X, fh * .27, Z + .18, '#5b3a22', 'wood'); for (let t = 0; t < 5; t++) q.sph(.16, X - s * .28 + t * s * .14, fh * .27 + .3, Z + .22, t % 2 ? flowers : '#3f7a35', 'soft', .9, 5); } } else { q.beam([X - s / 2, fh * .32, Z], [X + s / 2, fh * .95, Z], b * .8, beam); q.beam([X + s / 2, fh * .32, Z], [X - s / 2, fh * .95, Z], b * .8, beam); } }
        }); y += fh;
      }
      const R = W * .82; k.prism(W + .9, R, D + .9, 0, y, 0, roof, 'tile'); k.prism(W * .96, R * .96, D + .1, 0, y + .02, 0, c, 'plaster'); const Z = D / 2 + .07; for (const s of [-1, 1]) k.beam([s * W * .48, y, Z], [0, y + R * .96, Z], .22, beam); k.box(W * .6, .2, .15, 0, y + R * .36, Z, beam, 'wood', 0); k.box(.2, R * .9, .15, 0, y, Z, beam, 'wood', 0); k.win('small', .8, 1, -.8, y + R * .08, Z + .02); k.win('small', .8, 1, .8, y + R * .08, Z + .02);
      for (const s of [-1, 1]) for (const zz of [-D * .22, D * .22]) k.at(s * W * .3, y + R * .28, zz, s * Math.PI / 2, q => { q.box(1.1, 1.1, 1.4, 0, 0, 0, c, 'plaster'); q.prism(1.5, .7, 1.8, 0, 1.1, 0, roof, 'tile'); q.win('dormer', .8, .8, 0, .15, .72); });
      k.box(.7, 2, .7, W * .22, y + R * .5, -D * .3, '#a86a50', 'brick');
    });
  }
  /* ───── 巴黎奧斯曼樓 ───── */
  hauss(o) {
    const { x = 0, z = 0, ry = 0, w = 16, d = 11, floors = 5, c = '#d9ccb0', shop } = o, fh = 3.3;
    return this.at(x, 0, z, ry, k => {
      const h = floors * fh; k.box(w, h, d, 0, 0, 0, c, 'stone'); const F = [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]];
      for (const [a, L, D] of F) k.at(0, 0, 0, a, q => { const n = Math.max(2, Math.round(L / 2.5)); for (let i = 0; i < n; i++) { const X = -L / 2 + (i + .5) * L / n; if (shop && a === 0) { q.win('shop', L / n * .86, 2.5, X, .3, D / 2 + .05); } else q.win('arch', 1.4, 2.6, X, .25, D / 2 + .04); } if (shop && a === 0) { q.box(L * .98, .55, .3, 0, 2.95, D / 2 + .1, shop); q.tilt(0, 2.9, D / 2 + .1, .95, 0, 0, t => t.box(L * .94, 1.6, .05, 0, 0, 0, shop, 'cloth', 0)); }
        q.wins('french', n, floors - 1, L, h - fh, 0, fh, D / 2, { fw: .5, fh: .74, sill: '#cbbd9f' }); for (const fl of [1, floors - 1]) { q.box(L + .5, .16, .8, 0, fh * fl + .02, D / 2 + .3, '#cfc2a6'); q.box(L + .4, .05, .05, 0, fh * fl + .95, D / 2 + .66, '#22262a', 'metal', 0); for (let i = 0; i <= L / .5; i++) q.box(.035, .85, .035, -L / 2 + i * .5, fh * fl + .15, D / 2 + .66, '#22262a', 'metal', 0); } });
      k.box(w + .8, .4, d + .8, 0, h, 0, '#cfc2a6'); k.hip(w + .2, 3.4, d + .2, 0, h + .4, 0, '#5d6a76', 'slate', .82, .72); k.hip(w * .83, .9, d * .73, 0, h + 3.8, 0, '#77838d', 'slate', .7, .1);
      for (const [a, L, D] of F) k.at(0, h + .5, 0, a, q => { const n = Math.max(2, Math.round(L / 3)); for (let i = 0; i < n; i++) { const X = -L / 2 + (i + .5) * L / n; q.box(1.25, 1.9, 1.2, X, 0, D / 2 - .6, '#d8ccb3'); q.win('dormer', .95, 1.55, X, .1, D / 2 + .03); q.hemi(.7, X, 1.9, D / 2 - .5, '#5d6a76', 'slate', .5, 8); } });
      for (const s of [-1, 1]) { k.box(.8, 3, d * .5, s * w * .4, h + 2.6, 0, '#b9a98a', 'brick'); for (let i = 0; i < 5; i++) k.cyl(.13, .16, .6, s * w * .4, h + 5.6, -d * .2 + i * d * .1, '#b0603f'); }
    });
  }
  /* ───── 英式連棟 ───── */
  terrace(o) {
    const { x = 0, z = 0, ry = 0, w = 6, d = 9, floors = 3, c = '#f1eee6', m = 'plaster', door = '#1c3f6e', shop } = o, fh = 3.2, h = floors * fh;
    return this.at(x, 0, z, ry, k => {
      k.box(w, h, d, 0, 0, 0, c, m); k.wins('georgian', 2, floors - 1, w * .95, h - fh, 0, fh, d / 2, { fw: .44, fh: .66, sill: '#fff', lintel: '#fff' }); k.at(0, 0, 0, Math.PI, q => q.wins('georgian', 2, floors, w * .95, h, 0, .3, d / 2, { fw: .4, fh: .5 })); k.box(w + .3, .4, d + .4, 0, h - .3, 0, '#fbf9f3'); k.box(w, .8, .3, 0, h, d / 2 - .15, c, m); k.hip(w, 1.8, d, 0, h + .05, -.2, '#59616a', 'slate', 1, .1);
      if (shop) { k.win('shop', w * .6, 2.4, -w * .15, .4, d / 2 + .05); k.box(w * .96, .55, .3, 0, 2.8, d / 2 + .12, shop); k.win('door', 1.1, 2.4, w * .33, .2, d / 2 + .05, door); } else { k.win('georgian', w * .3, 1.9, -w * .2, .9, d / 2 + .04); k.win('door', 1.15, 2.5, w * .24, .5, d / 2 + .05, door); for (const s of [-1, 1]) k.cyl(.13, .15, 2.7, w * .24 + s * .85, .4, d / 2 + .75, '#fff', 'plain', 10); k.box(2.2, .35, 1.2, w * .24, 3.1, d / 2 + .5, '#fff'); for (let i = 0; i < 3; i++) k.box(1.7, .16, 1.3 - i * .35, w * .24, i * .16, d / 2 + .65 - i * .17, '#d8d4ca', 'stone'); }
      k.box(.9, 2, 1.6, w * .46, h + .6, 0, '#b08a5c', 'brick'); for (let i = 0; i < 3; i++) k.cyl(.12, .15, .5, w * .46, h + 2.6, -.5 + i * .5, '#b0603f');
    });
  }
  /* ───── 哥德式構件 ───── */
  pinnacle(h, x, y, z, c = '#c9bda4', r = .35) { this.box(r * 1.6, h * .45, r * 1.6, x, y, z, c, 'stone', 0); this.cone(r * 1.15, h * .55, x, y + h * .45, z, c, 'stone', 4); return this.sph(r * .3, x, y + h, z, c, 'plain', 1.3, 5); }
  gtower(o) { // 哥德塔：逐層收分＋尖頂
    const { x = 0, y = 0, z = 0, w = 7, tiers = [10, 9, 8], spire = 14, c = '#c9bda4', sc, clock, open, win = 'gothic' } = o; let Y = y, W = w;
    tiers.forEach((t, i) => { this.box(W, t, W, x, Y, z, c, 'stone'); this.box(W + .5, .35, W + .5, x, Y + t - .3, z, c, 'stone', 0); for (let a = 0; a < 4; a++) this.at(x, Y, z, a * Math.PI / 2, k => { const top = i === tiers.length - 1; for (const s of (top || W > 6 ? [-1, 1] : [0])) k.win(top && open ? 'gothic' : win, W * .3, t * .68, s * W * .21, t * .14, W / 2 + .05, '#fff', 0, false); for (const s of [-1, 1]) k.box(W * .13, t + .3, W * .1, s * W * .46, 0, W / 2 + .1, c, 'stone', 0); if (clock && i === tiers.length - 1 - (clock === 2 ? 1 : 0)) k.clock(W * .28, 0, t * .5, W / 2 + .2); }); Y += t; if (i < tiers.length - 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.pinnacle(t * .38, x + sx * W * .47, Y, z + sz * W * .47, c, W * .06); W *= .87; });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.pinnacle(spire ? spire * .4 : 3, x + sx * W * .5, Y, z + sz * W * .5, c, W * .08); if (spire) { this.cyl(.05, W * .5, spire, x, Y, z, sc || c, sc ? 'slate' : 'stone', 8); for (let i = 1; i < 6; i++) { const t = i / 6; this.tor(W * .5 * (1 - t) + .05, .12, x, Y + spire * t, z, c, 'stone', Math.PI / 2); } this.box(.12, 1.8, .12, x, Y + spire, z, '#c9a03c', 'gold', 0); this.box(.9, .12, .12, x, Y + spire + 1.1, z, '#c9a03c', 'gold', 0); } else this.crenel(W, W, x, Y, z, c);
    return Y;
  }
  crenel(w, d, x, y, z, c = '#b9ab92', m = 'stone') { const s = 1.1; for (const [L, a, D] of [[w, 0, d], [d, Math.PI / 2, w], [w, Math.PI, d], [d, -Math.PI / 2, w]]) this.at(x, y, z, a, k => { const n = Math.max(2, Math.round(L / (2 * s))); for (let i = 0; i <= n; i++) k.box(s * .9, 1, .4, -L / 2 + i * L / n, 0, D / 2 - .1, c, m, 0); k.box(L, .35, .4, 0, 0, D / 2 - .1, c, m, 0); }); return this; }
  nave(o) { // 中殿：沿 z 延伸，正面 +z
    const { x = 0, z = 0, w = 12, l = 34, h = 13, rh = 8, c = '#c9bda4', roof = '#5b6570', aisle = 5, bays, butt = 1, win = 'stained', apse = 1 } = o, n = bays || Math.round(l / 5);
    this.box(w, h, l, x, 0, z, c, 'stone'); this.prism(w + .8, rh, l + .4, x, h, z, roof, 'slate'); this.prism(w * .98, rh * .97, l + .6, x, h, z, c, 'stone');
    if (aisle) this.box(w + aisle * 2, h * .52, l, x, 0, z, c, 'stone'); if (aisle) for (const s of [-1, 1]) { this.at(x + s * (w / 2 + aisle / 2), h * .52, z, 0, k => k.ext(s > 0 ? [[-aisle / 2, 0], [aisle / 2, 0], [-aisle / 2, h * .2]] : [[-aisle / 2, 0], [aisle / 2, 0], [aisle / 2, h * .2]], l, 0, 0, 0, roof, 'slate')); }
    for (const s of [-1, 1]) this.at(x, 0, z, s * Math.PI / 2, k => { for (let i = 0; i < n; i++) { const X = -l / 2 + (i + .5) * l / n; k.win(win, l / n * .5, h * .34, X, h * .6, w / 2 + .05); if (aisle) k.win(win, l / n * .46, h * .32, X, h * .1, w / 2 + aisle + .05); if (butt) { const B = X + l / n / 2, Z = w / 2 + aisle; k.box(.7, h * .66, 1.5, B, 0, Z + .5, c, 'stone'); k.pinnacle(3.4, B, h * .66, Z + .7, c, .4); if (aisle) k.beam([B, h * .7, Z + .4], [B, h * .92, w / 2], .45, c, 'stone'); } } });
    if (apse) { this.cyl(w / 2, w / 2, h, x, 0, z - l / 2, c, 'stone', 16); this.cone(w / 2 + .4, rh, x, h, z - l / 2, roof, 'slate', 16); for (let i = 0; i < 5; i++) { const a = Math.PI + (i - 2) * .62; this.at(x, 0, z - l / 2, a, k => k.win(win, w * .2, h * .6, 0, h * .22, w / 2 + .1)); } }
    return this;
  }
  /* 古典構件 */
  col(h, r, x, z, y = 0, c = '#e2d9c6', m = 'plain') { this.box(r * 2.7, r * .7, r * 2.7, x, y, z, c, m, 0); this.cyl(r * .84, r, h - r * 1.7, x, y + r * .7, z, c, m, 12); this.cyl(r * 1.35, r * .85, r * .6, x, y + h - r, z, c, m, 12); return this.box(r * 2.8, r * .4, r * 2.8, x, y + h - r * .4, z, c, m, 0); }
  portico(w, h, d, n, x, y, z, c = '#e2d9c6', ped = 1) { this.at(x, y, z, 0, k => { for (let i = 0; i < n; i++) k.col(h, w / n * .17, -w / 2 + w / n * (i + .5), d / 2 - .6, 0, c); k.box(w + .6, h * .16, d, 0, h, 0, c, 'stone'); k.box(w + 1.2, .3, d + .6, 0, h * 1.16, 0, c); if (ped) { k.ext([[-w / 2 - .6, 0], [w / 2 + .6, 0], [0, w * .16]], d + .4, 0, h * 1.16 + .3, 0, c, 'stone'); k.ext([[-w / 2 + 1, .35], [w / 2 - 1, .35], [0, w * .16 - .4]], .1, 0, h * 1.16 + .3, d / 2 + .22, '#b9ad97', 'stone'); for (let i = -3; i <= 3; i++) k.cyl(.16, .28, w * .1 * (1 - Math.abs(i) / 4.6), i * w * .1, h * 1.16 + .75, d / 2 + .3, c, 'plain', 7); } }); return this; }
  dome(r, x, y, z, c, m = 'slate', o = {}) { const dh = o.dh || r * .7; this.cyl(r, r, dh, x, y, z, o.dc || '#ddd2bc', 'stone', 28); const n = o.n || 16; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; this.at(x, y, z, a, k => { k.cyl(r * .035, r * .04, dh * .86, 0, dh * .05, r + r * .06, o.dc || '#e6dcc8', 'plain', 7); }); if (i % 2 === 0) this.at(x, y, z, a + Math.PI / n, k => k.win('arch', r * .26, dh * .7, 0, dh * .13, r + .05)); } this.cyl(r * 1.1, r * 1.1, r * .08, x, y + dh, z, o.dc || '#ddd2bc', 'stone', 28); this.hemi(r, x, y + dh + r * .08, z, c, m, o.sy || 1.1, 28); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, pts = []; for (let j = 0; j <= 7; j++) { const t = j / 7 * 1.5; pts.push([x + Math.cos(a) * r * 1.01 * Math.cos(t), y + dh + r * .08 + Math.sin(t) * r * (o.sy || 1.1), z + Math.sin(a) * r * 1.01 * Math.cos(t)]); } this.tube(pts, r * .018, o.rib || c, o.rib ? 'gold' : m, 10, 4); } const T = y + dh + r * .08 + r * (o.sy || 1.1); this.cyl(r * .13, r * .15, r * .36, x, T - .1, z, o.dc || '#ddd2bc', 'stone', 10); this.hemi(r * .16, x, T + r * .25, z, c, m, 1.2, 10); this.sph(r * .05, x, T + r * .52, z, '#d5aa3e', 'gold'); this.box(r * .02, r * .24, r * .02, x, T + r * .55, z, '#d5aa3e', 'gold', 0); this.box(r * .12, r * .02, r * .02, x, T + r * .68, z, '#d5aa3e', 'gold', 0); return T; }
  clock(r, x, y, z, face = '#f6f1e2', hand = '#1b1b1b') { const h = this.stage.hour; this.tilt(x, y, z, Math.PI / 2, 0, 0, k => { k.cyl(r, r, .1, 0, 0, 0, face, 'plain', 28); }); this.tor(r, r * .06, x, y, z + .1, '#c79d3c', 'gold'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; this.tilt(x + Math.sin(a) * r * .8, y + Math.cos(a) * r * .8, z + .12, 0, 0, -a, k => k.box(r * .06, r * .18, .02, 0, -r * .09, 0, hand, 'plain', 0)); } const A = (h % 12) / 12 * 6.2832, B = (h % 1) * 6.2832; this.tilt(x, y, z + .14, 0, 0, -A, k => k.box(r * .09, r * .5, .03, 0, 0, 0, hand, 'plain', 0)); return this.tilt(x, y, z + .17, 0, 0, -B, k => k.box(r * .06, r * .78, .03, 0, 0, 0, hand, 'plain', 0)); }
  statue(x, y, z, h = 2, c = '#5d7a6c', m = 'plain', ry = 0) { return this.at(x, y, z, ry, k => { k.lathe([[.26, 0], [.24, .1], [.17, .5], [.2, .72], [.12, .82], [0, .84]].map(p => [p[0] * h * .8, p[1] * h]), 0, 0, 0, c, m, 10); k.sph(h * .075, 0, h * .91, 0, c, m, 1.2, 8); k.bar([h * .14, h * .76, 0], [h * .22, h * .5, h * .1], h * .035, c, m); k.bar([-h * .14, h * .76, 0], [-h * .24, h * .62, h * .14], h * .035, c, m); }); }
  horse(x, y, z, ry, c = '#4c3a2b', m = 'plain', s = 1) { return this.at(x, y, z, ry, k => { k.tilt(0, 1.25, 0, 0, 0, 0, q => q.put(tpl('hb', () => new THREE.CapsuleGeometry(.32, 1, 4, 10).rotateX(Math.PI / 2)), m, c)); k.bar([0, 1.4, .7], [0, 2, 1.05], .17, c, m, 8); k.tilt(0, 2, 1.2, .7, 0, 0, q => q.box(.2, .24, .6, 0, 0, 0, c, m)); for (const [a, b] of [[-.2, .55], [.2, .55], [-.2, -.55], [.2, -.55]]) k.bar([a, 1.1, b], [a, 0, b + .05], .075, c, m); k.bar([0, 1.4, -.8], [0, .7, -1.05], .07, '#221a14', 'soft'); }, s); }

  /* ───── 植栽 ───── */
  tree(x, z, h = 7, o = {}) {
    const r = this.r, y = o.y || 0, col = o.c || ['#6f9a45', '#5f8a3e', '#7da64e'][Math.floor(r() * 3)], type = o.t || 'round';
    if (type === 'poplar') { this.cyl(.12, .2, h * .25, x, y, z, '#6b5640', 'wood', 6); return this.leaves(x, y + h * .58, z, h * .11, h * .44, 90, col, h * .13); }
    if (type === 'pine') { this.cyl(.1, .2, h * .3, x, y, z, '#5b4431', 'wood', 6); for (let i = 0; i < 4; i++) this.cone(h * (.24 - i * .045), h * .34, x, y + h * (.18 + i * .19), z, o.c || '#3c6140', 'soft', 9); return this; }
    if (type === 'cube') { this.cyl(.1, .13, h * .5, x, y, z, '#6b5640', 'wood', 6); return this.box(h * .42, h * .5, h * .42, x, y + h * .45, z, col, 'grass', .25); }
    if (type === 'topiary') { this.cone(h * .24, h, x, y, z, col, 'grass', 12); return this; }
    this.cyl(h * .022, h * .04, h * .5, x, y, z, '#6b5640', 'wood', 7); for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); this.bar([x, y + h * .36, z], [x + Math.cos(a) * h * .16, y + h * .6, z + Math.sin(a) * h * .16], h * .014, '#6b5640', 'wood'); }
    return this.leaves(x, y + h * .67, z, h * (o.w || .3), h * .32, Math.round(84 * (o.dense || 1)), col, h * .19);
  }
  leaves(x, y, z, rx, ry, n, col, size) { const r = this.r, b = this.buf('leaf'); b.need(n * 6); const e = this.M; const C = new THREE.Color(col), v = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3(), q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < n; i++) { const a = r() * 6.283, u = r() * 2 - 1, s = Math.sqrt(1 - u * u), R = .38 + .62 * Math.cbrt(r()); O.set(Math.cos(a) * s * rx * R, u * ry * R, Math.sin(a) * s * rx * R); q.setFromEuler(E.set(r() * 6.28, r() * 6.28, r() * 6.28)); const sz = size * (.75 + r() * .5), k = (.62 + .5 * (u * .5 + .5)) * (.88 + r() * .24); N.set(O.x / rx, O.y / ry + .35, O.z / rx).normalize().transformDirection(e); for (const [U, V] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((U - .5) * sz, (V - .5) * sz, 0).applyQuaternion(q).add(O); v.x += x; v.y += y; v.z += z; v.applyMatrix4(e); const j = b.n++; b.p.set([v.x, v.y, v.z], j * 3); b.N.set([N.x, N.y, N.z], j * 3); b.u.set([U, V], j * 2); b.c.set([C.r * k, C.g * k, C.b * k], j * 3); } } return this; }
  hedge(w, h, d, x, z, c = '#4f7a38', y = 0) { return this.box(w, h, d, x, y, z, c, 'grass', .3); }
  bed(w, d, x, z, cols, o = {}) { // 花壇
    const r = this.r, n = Math.round(w * d * (o.n || 5)), y = o.y || 0; if (o.rim !== 0) this.box(w + .3, .18, d + .3, x, y, z, o.rim || '#8c8272', 'stone'); this.box(w, .22, d, x, y, z, '#4b3a28'); for (let i = 0; i < n; i++) { const X = x + (r() - .5) * w * .94, Z = z + (r() - .5) * d * .94, H = (o.h || .4) * (.8 + r() * .5); this.cone(.05, H, X, y + .2, Z, '#4d8a3a', 'soft', 3); this.sph(.11, X, y + .22 + H, Z, cols[Math.floor(r() * cols.length)], 'soft', 1, 5); } return this; }
  ivy(w, h, x, y, z, n = 40, c = '#4e7f3c') { const r = this.r; for (let i = 0; i < n; i++) this.leaves(x + (r() - .5) * w, y + r() * h, z, .3, .3, 2, c, .9); return this; }

  /* ───── 街道傢俱 ───── */
  lamp(x, z, h = 4.4, o = {}) { const c = o.c || '#23303a', y = o.y || 0; this.cyl(.16, .24, .5, x, y, z, c, 'metal', 8); this.cyl(.055, .09, h - .9, x, y + .5, z, c, 'metal', 8); if (o.arms) for (let i = 0; i < o.arms; i++) { const a = i / o.arms * 6.28, X = x + Math.cos(a) * .7, Z = z + Math.sin(a) * .7; this.tube([[x, y + h - .9, z], [x + Math.cos(a) * .5, y + h - .95, z + Math.sin(a) * .5], [X, y + h - .5, Z]], .035, c, 'metal', 6, 4); this.sph(.22, X, y + h - .25, Z, '#fff3d8', 'lamp', 1, 10); } else { this.cyl(.24, .14, .5, x, y + h - .45, z, '#fff1d0', 'lamp', 6); this.cone(.32, .3, x, y + h + .05, z, c, 'metal', 6); } if (!o.quiet) this.stage.lampAt.push([x, y + h, z, this.M]); return this; }
  bench(x, z, ry = 0, c = '#6e4e30', y = 0) { return this.at(x, y, z, ry, k => { for (let i = 0; i < 3; i++) k.box(1.8, .06, .14, 0, .45, -.18 + i * .18, c, 'wood', 0); for (let i = 0; i < 2; i++) k.box(1.8, .14, .05, 0, .65 + i * .2, -.3, c, 'wood', 0); for (const s of [-.75, .75]) { k.box(.07, .45, .5, s, 0, 0, '#22282c', 'metal', 0); k.box(.06, .6, .06, s, .4, -.3, '#22282c', 'metal', 0); } }); }
  bollard(x, z, c = '#7b2a22', y = 0) { this.cyl(.1, .13, .85, x, y, z, c, 'plain', 8); return this.sph(.13, x, y + .9, z, c, 'plain', .8, 8); }
  rail(a, b, h = 1, c = '#23303a', y = 0, gap = 1.4) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap)); for (let i = 0; i <= n; i++) { const t = i / n; this.cyl(.035, .045, h, a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, c, 'metal', 5); } for (const H of [h, h * .5]) this.bar([a[0], y + H, a[1]], [b[0], y + H, b[1]], .03, c, 'metal', 4); return this; }
  balustrade(a, b, y = 0, c = '#d5cbb5', h = 1.05) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); return this.at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ang, k => { k.box(L, .16, .42, 0, 0, 0, c, 'stone', 0); k.box(L, .16, .45, 0, h - .16, 0, c, 'stone', 0); const n = Math.round(L / .42); for (let i = 0; i < n; i++) k.cyl(.07, .1, h - .32, -L / 2 + (i + .5) * L / n, .16, 0, c, 'plain', 6); for (let i = 0; i <= Math.round(L / 5); i++) k.box(.5, h + .1, .5, -L / 2 + i * L / Math.max(1, Math.round(L / 5)), 0, 0, c, 'stone', 0); }); }
  table(x, z, c = '#e9e3d4', o = {}) { const y = o.y || 0; this.cyl(.42, .42, .05, x, y + .74, z, c, 'gloss', 14); this.cyl(.035, .035, .74, x, y, z, '#2a2a2a', 'metal', 6); this.cyl(.22, .25, .04, x, y, z, '#2a2a2a', 'metal', 10); this.cyl(.05, .035, .1, x + .12, y + .79, z + .1, '#fff', 'gloss', 8); this.cyl(.11, .08, .02, x - .14, y + .79, z - .06, '#fff', 'gloss', 10); for (let i = 0; i < 2; i++) { const a = (o.a || 0) + i * Math.PI; this.at(x + Math.sin(a) * .8, y, z + Math.cos(a) * .8, a + Math.PI, k => { k.box(.42, .05, .42, 0, .45, 0, o.chair || '#7c5a35', 'wood', 0); k.box(.42, .5, .05, 0, .5, -.2, o.chair || '#7c5a35', 'wood', 0); for (const p of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) k.box(.035, .45, .035, p[0], 0, p[1], '#2a2a2a', 'plain', 0); }); } if (o.umb) { this.cyl(.03, .03, 2.5, x, y, z, '#ddd', 'metal', 5); this.cone(1.5, .6, x, y + 2.3, z, o.umb, 'cloth', 8); } return this; }
  stall(x, z, ry, c = '#c33b2e', goods = ['#e2b13c', '#d8532c', '#6c9c3a'], o = {}) { const r = this.r; return this.at(x, 0, z, ry, k => { k.box(2.8, .85, 1.2, 0, 0, 0, '#8a6844', 'wood'); for (const [a, b] of [[-1.4, -.8], [1.4, -.8], [-1.4, .9], [1.4, .9]]) k.cyl(.04, .04, b < 0 ? 2.6 : 2.2, a, 0, b, '#e8e4da', 'metal', 5); for (let i = 0; i < 7; i++) k.tilt(-1.36 + i * .453, 2.4, .05, .22, 0, 0, q => q.box(.453, .04, 2.1, 0, 0, 0, i % 2 ? '#f5efe2' : c, 'cloth', 0)); for (let i = 0; i < 36; i++) { const g = Math.floor(i / 6); k[o.box ? 'box' : 'sph'](...(o.box ? [.26, .16, .2, -1.15 + g * .46 + (r() - .5) * .1, .85 + Math.floor((i % 6) / 3) * .16, -.32 + (i % 3) * .3, goods[(g + (i % 2)) % goods.length], 'plain', 0] : [.12, -1.15 + g * .46 + (r() - .5) * .16, .95 + (i % 2) * .1, -.4 + (i % 6) * .15, goods[g % goods.length], 'gloss', .9, 7])); } }); }
  flag(x, y, z, cols, o = {}) { const h = o.h || 6, dir = o.v; this.cyl(.05, .07, h, x, y, z, '#e6e6e6', 'metal', 6); this.sph(.1, x, y + h, z, '#d5aa3e', 'gold', 1, 6); const W = 2.4, H = 1.5, n = cols.length; for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) { if (dir) this.box(W / n / 4, H, .03, x + W / n * i + W / n / 4 * (s + .5), y + h - H - .15, z, cols[i], 'cloth', 0); else this.box(W / 4, H / n, .03, x + W / 4 * (s + .5), y + h - .15 - H / n * (i + 1), z, cols[i], 'cloth', 0); } return this; }
  stairs(w, n, rise, run, x, y, z, c = '#cfc6b3', m = 'stone') { for (let i = 0; i < n; i++) this.box(w, rise * (i + 1), run, x, y, z - i * run, c, m, 0); return this; }
  arches(n, span, h, d, x, y, z, c, o = {}) { // 連拱（橋、廊）：沿 x 排列
    const W = n * span + (o.p || 1), P = [[-W / 2, 0]], holes = []; const top = h + (o.top || 1); P.push([W / 2, 0], [W / 2, top], [-W / 2, top]); for (let i = 0; i < n; i++) { const cx = -W / 2 + (o.p || 1) / 2 + span * (i + .5), R = (span - (o.p || 1)) / 2, s = Math.max(.02, h - R * (o.flat || 1)), pts = [[cx - R, .01], [cx - R, s]]; for (let a = 1; a < 12; a++) pts.push([cx - R * Math.cos(a / 12 * Math.PI), s + R * (o.flat || 1) * (o.point ? Math.pow(Math.sin(a / 12 * Math.PI), .7) * 1.1 : Math.sin(a / 12 * Math.PI))]); pts.push([cx + R, s], [cx + R, .01]); holes.push(pts.reverse()); } return this.ext(P, d, x, y, z, c, o.m || 'stone', holes); }

  /* ───── 招牌（共用一張圖集） ───── */
  sign(text, w, h, x, y, z, o = {}) { const uv = this.stage.signUV(text, w / h, o); this.quad(w, h, x, y, z, uv, '#fff', 'sign', o.ry || 0); return this; }
  hull(L, W, H, c, o = {}) { // 船身
    const n = 14, prof = t => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, .06 + t * .9))), o.p || .55), v = [], f = (t, s, y) => { const p = Math.max(.03, prof(t) * (o.punt ? 1 : 1)); return [s * W / 2 * (o.punt ? .82 + .18 * p : p) * (.62 + .38 * y), y * H + (o.sheer || .25) * Math.pow(Math.abs(t - .5) * 2, 2.4) * (y), (t - .5) * L]; };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const s of [-1, 1]) { const A = f(a, s, 0), B = f(b, s, 0), C = f(b, s, 1), D = f(a, s, 1); s > 0 ? v.push(...A, ...C, ...B, ...A, ...D, ...C) : v.push(...A, ...B, ...C, ...A, ...C, ...D); } const A = f(a, -1, 0), B = f(a, 1, 0), C = f(b, 1, 0), D = f(b, -1, 0); v.push(...A, ...B, ...C, ...A, ...C, ...D); const y = o.deck ?? .7, d1 = f(a, -1, y), d2 = f(a, 1, y), d3 = f(b, 1, y), d4 = f(b, -1, y); v.push(...d1, ...d3, ...d2, ...d1, ...d4, ...d3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); this.put(g, o.m || 'gloss', c); const e1 = [], e2 = []; for (let i = 0; i <= n; i++) { e1.push(f(i / n, -1, 1)); e2.push(f(i / n, 1, 1)); } this.tube(e1, .06, o.rim || '#e9dfc8', 'plain', 20, 4); return this.tube(e2, .06, o.rim || '#e9dfc8', 'plain', 20, 4);
  }
}
