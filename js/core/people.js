// 人物系統：分件實例化（頭、髮、軀幹、四肢…），數十人只需十幾次繪製
import * as THREE from 'three';
import { mulberry } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function merge(list) { // [geo, color?]
  const p = [], n = [], c = [], C = new THREE.Color(); for (let [g, col] of list) { g = g.index ? g.toNonIndexed() : g; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); C.set(col || '#fff'); for (let i = 0; i < g.attributes.position.count; i++) c.push(C.r, C.g, C.b); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o;
}
const S = (r, x, y, z, sx = 1, sy = 1, sz = 1, s = 12) => new THREE.SphereGeometry(r, s, Math.ceil(s * .75)).scale(sx, sy, sz).translate(x, y, z);
const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const L = (pts, sz = 1, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).scale(1, 1, sz);
const C = (a, b, h, x, y, z, s = 8) => new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z);
const cap = (r, l, y) => new THREE.CapsuleGeometry(r, l, 3, 9).translate(0, y, 0);
function bikeGeo() { const k = '#22282e', o = []; for (const z of [-.52, .55]) { o.push([new THREE.TorusGeometry(.33, .022, 5, 20).rotateY(Math.PI / 2).translate(0, .34, z), k]); for (let i = 0; i < 6; i++) o.push([C(.004, .004, .64, 0, 0, 0, 3).rotateX(i * Math.PI / 6).translate(0, .34, z), '#aaa']); } const bar = (a, b, r, c) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); o.push([g, c]); }; const c = '#2c5a7a'; bar(V(0, .34, -.52), V(0, .32, -.02), .018, c); bar(V(0, .32, -.02), V(0, .86, -.18), .02, c); bar(V(0, .32, -.02), V(0, .82, .4), .022, c); bar(V(0, .34, -.52), V(0, .75, -.15), .014, c); bar(V(0, .34, .55), V(0, 1.02, .36), .018, k); bar(V(-.26, 1.03, .26), V(.26, 1.03, .26), .016, '#999'); o.push([B(.15, .06, .24, 0, .89, -.2), '#3a2a1c'], [B(.3, .2, .26, 0, .98, .52), '#8a6a40']); return merge(o); }

const GEO = {};
function geos() {
  if (GEO.torso) return;
  GEO.torso = merge([[L([[.001, .84], [.15, .85], [.165, .95], [.155, 1.08], [.195, 1.26], [.2, 1.35], [.165, 1.41], [.07, 1.455], [.001, 1.46]], .66)], [B(.012, .5, .01, 0, 1.12, .118), '#777']]);
  GEO.head = merge([[C(.048, .056, .12, 0, 1.47, 0)], [S(.112, 0, 1.605, .005, .88, 1.12, .96, 16)], [S(.02, 0, 1.6, .112, .8, 1.2, 1, 6)], [S(.024, -.1, 1.6, 0, .5, 1.2, 1, 6)], [S(.024, .1, 1.6, 0, .5, 1.2, 1, 6)]]);
  GEO.face = merge([[S(.017, -.038, 1.625, .1, 1, .8, .5, 8), '#fff'], [S(.017, .038, 1.625, .1, 1, .8, .5, 8), '#fff'], [S(.0095, -.037, 1.625, .108, 1, 1, .6, 6), '#20160f'], [S(.0095, .037, 1.625, .108, 1, 1, .6, 6), '#20160f'], [B(.034, .006, .01, -.038, 1.651, .106), '#2c1d13'], [B(.034, .006, .01, .038, 1.651, .106), '#2c1d13'], [B(.044, .009, .01, 0, 1.555, .101), '#a8483f']]);
  const capHair = new THREE.SphereGeometry(.122, 14, 9, 0, 6.2832, 0, 1.75).scale(.92, 1.1, 1.02).rotateX(-.32).translate(0, 1.618, -.012);
  GEO.hair0 = merge([[capHair]]); GEO.hair1 = merge([[capHair], [new THREE.CapsuleGeometry(.092, .16, 4, 10).scale(1.1, 1, .6).translate(0, 1.49, -.075)]]); GEO.hair2 = merge([[capHair], [S(.058, 0, 1.7, -.1, 1, 1, 1, 9)]]);
  GEO.arm = merge([[cap(.05, .22, -.12)], [cap(.041, .2, -.37).rotateX(-.12)]]); GEO.hand = merge([[S(.042, 0, -.55, .065, .75, 1.25, 1, 8)]]);
  GEO.thigh = merge([[cap(.078, .28, -.18)]]); GEO.shin = merge([[cap(.058, .3, -.2)]]); GEO.shoe = merge([[B(.085, .06, .2, 0, -.395, .045)], [S(.045, 0, -.385, .14, .95, .75, 1, 8)]]);
  GEO.skirt = merge([[L([[.155, 1.0], [.2, .85], [.29, .38], [.28, .37], [.001, .86]], .8, 16)]]); GEO.pack = merge([[S(.17, 0, 1.17, -.2, 1, 1.28, .62, 10)], [B(.03, .36, .02, -.1, 1.24, .115), '#555'], [B(.03, .36, .02, .1, 1.24, .115), '#555']]);
  GEO.bear = merge([[S(.15, 0, 1.79, -.01, .95, 1.28, 1, 12), '#15120f'], [new THREE.TorusGeometry(.1, .008, 4, 12, 3.14).rotateZ(Math.PI).translate(0, 1.6, .04), '#c9a03c']]);
  GEO.cap = merge([[new THREE.SphereGeometry(.128, 12, 6, 0, 6.3, 0, 1.5).translate(0, 1.64, 0)], [B(.17, .014, .12, 0, 1.655, .14)]]); GEO.straw = merge([[C(.24, .24, .014, 0, 1.68, 0, 18)], [C(.105, .125, .12, 0, 1.74, 0, 14)], [C(.127, .127, .03, 0, 1.7, 0, 14), '#444']]);
  GEO.beret = merge([[S(.135, .025, 1.715, -.01, 1.08, .36, 1.08, 12)], [C(.006, .006, .03, .02, 1.77, 0, 4)]]); GEO.volen = merge([[L([[.13, 1.6], [.125, 1.7], [.07, 1.82], [.001, 1.9]], 1, 12)], [S(.05, -.13, 1.63, .02, 1.3, .7, .6, 6)], [S(.05, .13, 1.63, .02, 1.3, .7, .6, 6)]]);
  GEO.chef = merge([[C(.12, .11, .14, 0, 1.76, 0, 14)], [S(.145, 0, 1.86, 0, 1, .5, 1, 12)]]); GEO.beef = merge([[C(.21, .21, .015, 0, 1.69, 0, 18)], [C(.12, .125, .12, 0, 1.75, 0, 14)], [C(.128, .128, .025, 0, 1.71, 0, 14), '#c22']]);
  GEO.board = merge([[C(.1, .12, .1, 0, 1.73, 0, 12)], [B(.3, .014, .3, 0, 1.79, 0).rotateY(.78)]]); GEO.bike = bikeGeo();
}
const SKIN = ['#f0c8a8', '#e8b890', '#d99f76', '#b97a50', '#7f5135', '#f3d3b8'], HAIR = ['#2a1c14', '#5b3a22', '#8a6236', '#c9a366', '#1a1412', '#8d8a86', '#a5522c'], SH = ['#35506e', '#b7472f', '#e4ddcc', '#4d6a4a', '#d9a13c', '#6b4a6e', '#2d2f36', '#8fa9b8', '#c26a7a', '#7a8c55'], PT = ['#2c3440', '#4a4036', '#6d6f73', '#27303f', '#8a7658', '#394b63'];

const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), R0 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();

export class Crowd {
  constructor(stage) { geos(); this.stage = stage; this.list = []; this.r = mulberry(91 + stage.seed); }
  add(d) {
    const r = this.r, pick = a => a[Math.floor(r() * a.length)], o = d.look || {}, fem = o.fem ?? r() < .5;
    const p = { x: 0, y: 0, z: 0, ry: 0, speed: .9 + r() * .4, pose: d.path ? 'walk' : 'stand', ph: r() * 6.28, t: 0, h: (fem ? .95 : 1.02) + r() * .05, ...d, look: { shirt: pick(SH), pants: pick(PT), skin: pick(SKIN), hair: pick(HAIR), shoe: pick(['#2a2320', '#e8e4dc', '#6b4a30']), style: fem ? 1 + Math.floor(r() * 2) : 0, skirt: fem && r() < .3 ? pick(SH) : null, pack: r() < .22 ? pick(SH) : null, hat: null, hatc: '#444', ...o } };
    if (p.path) { p.pts = p.path.map(q => V(q[0], q[2] ?? p.y, q[1])); p.seg = 0; p.u = r(); if (d.start != null) { p.seg = d.start; p.u = 0; } else p.seg = Math.floor(r() * (p.pts.length - (p.loop ? 0 : 1))); p.dir = r() < .5 && !p.oneway ? -1 : 1; this.place(p, 0); }
    this.list.push(p); return p;
  }
  /* 沿路徑布置 n 位行人 */
  flow(n, path, o = {}) { for (let i = 0; i < n; i++) { const off = (this.r() - .5) * (o.w ?? 1.6); this.add({ ...o, path: path.map((q, j) => [q[0] + off, q[1] + off * (j % 2 ? .6 : -.6), q[2]]), look: { ...(o.look || {}) } }); } return this; }
  stand(n, x, z, w, d, o = {}) { const pose = o.pose; for (let i = 0; i < n; i++) this.add({ ...o, x: x + (this.r() - .5) * w, z: z + (this.r() - .5) * d, ry: o.ry != null ? o.ry + (this.r() - .5) * .7 : this.r() * 6.28, pose: pose || (this.r() < .4 ? 'talk' : 'stand') }); return this; }
  build() {
    const n = this.n = this.list.length; if (!n) return; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }); this.mat = mat; this.mesh = {}; this.idx = {};
    const mk = (k, geo, sel, c) => { const L = this.list.filter(sel); if (!L.length) return; const cnt = L.length, m = new THREE.InstancedMesh(GEO[geo], mat, cnt); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = !['face', 'hand', 'hands'].includes(geo); L.forEach((p, i) => { m.setColorAt(i, col.set(c(p))); (p.ix || (p.ix = {}))[k] = i; }); this.mesh[k] = m; this.stage.group.add(m); };
    const all = () => true, lk = k => p => p.look[k];
    mk('torso', 'torso', all, lk('shirt')); mk('head', 'head', all, lk('skin')); mk('face', 'face', all, () => '#fff'); for (const i of [0, 1, 2]) mk('hair' + i, 'hair' + i, p => p.look.style === i && !['bear', 'volen'].includes(p.look.hat), lk('hair'));
    for (const s of ['L', 'R']) { mk('arm' + s, 'arm', all, p => p.look.sleeve || p.look.shirt); mk('hand' + s, 'hand', all, p => p.look.glove || p.look.skin); mk('thigh' + s, 'thigh', all, lk('pants')); mk('shin' + s, 'shin', all, p => p.look.sock || p.look.pants); mk('shoe' + s, 'shoe', all, lk('shoe')); }
    mk('skirt', 'skirt', p => p.look.skirt, lk('skirt')); mk('pack', 'pack', p => p.look.pack, lk('pack')); for (const h of ['bear', 'cap', 'straw', 'beret', 'volen', 'chef', 'beef', 'board']) mk('hat' + h, h, p => p.look.hat === h, p => p.look.hat === 'bear' ? '#fff' : p.look.hatc); mk('bike', 'bike', p => p.pose === 'bike', () => '#fff');
    this.update(0);
  }
  place(p, dt) {
    const N = p.pts.length, a = p.pts[p.seg], b = p.pts[(p.seg + 1) % N], L = Math.hypot(b.x - a.x, b.z - a.z) || .01; p.u += p.dir * p.speed * (p.pose === 'bike' ? 3.2 : 1) * dt / L;
    if (p.u > 1) { if (p.loop || p.seg < N - 2) { p.seg = (p.seg + 1) % N; p.u = 0; } else if (p.oneway) { p.seg = 0; p.u = 0; } else { p.u = 1; p.dir = -1; } } else if (p.u < 0) { if (p.loop || p.seg > 0) { p.seg = (p.seg - 1 + N) % N; p.u = 1; } else { p.u = 0; p.dir = 1; } }
    const A = p.pts[p.seg], C = p.pts[(p.seg + 1) % N]; p.x = A.x + (C.x - A.x) * p.u; p.y = A.y + (C.y - A.y) * p.u; p.z = A.z + (C.z - A.z) * p.u; const t = Math.atan2((C.x - A.x) * p.dir, (C.z - A.z) * p.dir); let d = ((t - p.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.ry += dt ? d * Math.min(1, dt * 6) : d;
  }
  set(k, p, M) { const m = this.mesh[k], i = p.ix[k]; if (m && i != null) m.setMatrixAt(i, M); }
  update(dt) {
    if (!this.n) return; const t = this.stage.time;
    for (const p of this.list) {
      if (p.update) p.update(p, dt, t); const busy = p.busy && t < p.busy; let walking = false, pose = p.pose;
      if (busy) { let d = ((p.faceTo - p.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.ry += d * Math.min(1, dt * 7); if (pose === 'walk') pose = 'stand'; } else if (p.pts && (pose === 'walk' || pose === 'bike')) { this.place(p, dt); walking = pose === 'walk'; } else if (p.to) { const dx = p.to[0] - p.x, dz = p.to[1] - p.z, L = Math.hypot(dx, dz); if (L > .12) { const sp = Math.min(L, 2.4 * dt); p.x += dx / L * sp; p.z += dz / L * sp; const a = Math.atan2(dx, dz); let d = ((a - p.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.ry += d * Math.min(1, dt * 8); walking = true; } else { if (p.toRy != null) p.ry = p.toRy; p.to = null; } }
      const f = t * (walking ? 5.4 * p.speed ** .5 : 1) + p.ph, w = Math.sin(f); let aL = 0, aR = 0, zL = -.12, zR = .12, tL = 0, tR = 0, kL = 0, kR = 0, y = p.y, lean = 0;
      if (walking) { aL = -w * .5; aR = w * .5; tL = w * .48; tR = -w * .48; kL = Math.max(0, Math.cos(f)) * .75; kR = Math.max(0, -Math.cos(f)) * .75; y += Math.abs(Math.cos(f)) * .03 - .015; if (p.march) { aL *= 1.5; aR *= .1; } }
      else if (pose === 'sit') { tL = tR = -1.5; kL = kR = 1.45; y -= .4; aL = aR = -.6 + w * .03; } else if (pose === 'talk') { aL = -.7 + Math.sin(t * 2.3 + p.ph) * .35; aR = -.2 + Math.sin(t * 1.7 + p.ph) * .2; zL = -.2; } else if (pose === 'photo') { aL = aR = -1.55; zL = .28; zR = -.28; } else if (pose === 'work') { aL = -1 + Math.sin(t * 4 + p.ph) * .3; aR = -1 - Math.sin(t * 4 + p.ph) * .3; lean = .16; } else if (pose === 'pole') { aL = -1.9 + Math.sin(t * .9) * .5; aR = -1.6 + Math.sin(t * .9) * .5; zL = .2; zR = -.1; lean = .08 + Math.sin(t * .9) * .06; } else if (pose === 'play') { aL = -1.3 + Math.sin(t * 7) * .12; aR = -1.1 + Math.sin(t * 9) * .2; zR = -.3; lean = Math.sin(t * 2) * .03; } else if (pose === 'salute') { aR = -.1; aL = -.1; } else if (pose === 'bike') { const v = t * 6 + p.ph; tL = -1 + Math.sin(v) * .42; tR = -1 - Math.sin(v) * .42; kL = 1.15 - Math.sin(v) * .4; kR = 1.15 + Math.sin(v) * .4; aL = aR = -1; y += .1; lean = .12; } else { aL = w * .04; aR = -w * .04; lean = w * .01; }
      if (busy) { aR = -2.7 + Math.sin(t * 9) * .3; zR = .25; if (pose !== 'sit') tL = tR = kL = kR = 0; }
      if (p.hold === 'up') { aR = -2.6; zR = .1; }
      R0.compose(p0.set(p.x, y, p.z), q0.setFromEuler(e0.set(lean, p.ry, 0, 'YXZ')), s0.setScalar(p.h)); if (p.hide) R0.copy(ZERO);
      for (const k of ['torso', 'head', 'face', 'hair' + p.look.style, 'skirt', 'pack', 'hat' + p.look.hat]) this.set(k, p, R0);
      if (p.pose === 'bike') { m0.compose(p0.set(p.x, p.y, p.z), q0.setFromEuler(e0.set(0, p.ry, 0)), one); this.set('bike', p, m0); }
      const limb = (sx, a, z, k) => { m0.compose(p0.set(sx, 1.365, 0), q0.setFromEuler(e0.set(a, 0, z)), one).premultiply(R0); this.set('arm' + k, p, m0); this.set('hand' + k, p, m0); }, leg = (sx, a, kn, k) => { m0.compose(p0.set(sx, .87, 0), q0.setFromEuler(e0.set(a, 0, 0)), one).premultiply(R0); this.set('thigh' + k, p, m0); m1.compose(p0.set(0, -.41, 0), q0.setFromEuler(e0.set(kn, 0, 0)), one).premultiply(m0); this.set('shin' + k, p, m1); this.set('shoe' + k, p, m1); };
      limb(-.198, aL, zL, 'L'); limb(.198, aR, zR, 'R'); leg(-.088, tL, kL, 'L'); leg(.088, tR, kR, 'R');
    }
    for (const k in this.mesh) this.mesh[k].instanceMatrix.needsUpdate = true;
  }
  /* 滑鼠射線找人：射線與身體線段距離 */
  pick(ray, max) { let best = null, bd = max; for (const p of this.list) { if (p.hide) continue; for (const h of [.4, .9, 1.4]) { p0.set(p.x, p.y + h * p.h, p.z); const d = ray.direction.dot(s0.copy(p0).sub(ray.origin)); if (d < 0 || d > bd + .8) continue; if (ray.distanceToPoint(p0) < .24 + d * .006 && d < bd) { best = p; bd = d; } } } return best && { p: best, d: bd }; }
  dispose() { for (const k in this.mesh || {}) { this.mesh[k].dispose(); this.stage.group.remove(this.mesh[k]); } this.mat?.dispose(); }
}
