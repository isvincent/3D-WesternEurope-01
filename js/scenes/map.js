// 全景：西歐立體地圖、路線、會動的列車與飛機
import * as THREE from 'three';
import { PI, HP, windmill } from './common.js';
import { tower } from './fr2.js';
export const XY = (lon, lat) => [(lon - 3.6) * 10.6, -(lat - 50.2) * 16.4];
export const HUBS = [
  { n: '阿姆斯特丹', d: '5/5–5/8', lon: 4.9, lat: 52.42, cc: 'nl', go: ['amsterdam', 'museum', 'keukenhof', 'zaanse', 'volendam'] },
  { n: '鹿特丹・海牙', d: '5/9–5/12', lon: 4.42, lat: 51.86, cc: 'nl', go: ['rotterdam', 'kinderdijk', 'hague', 'delft'] },
  { n: '布魯日', d: '5/13', lon: 3.1, lat: 51.2, cc: 'be', go: ['bruges'] },
  { n: '根特', d: '5/14', lon: 3.8, lat: 51.02, cc: 'be', go: ['ghent'], hush: 1 },
  { n: '布魯塞爾', d: '5/15–5/16', lon: 4.6, lat: 50.72, cc: 'be', go: ['brussels', 'atomium'] },
  { n: '盧森堡', d: '5/17', lon: 6.13, lat: 49.61, cc: 'lu', go: ['luxembourg'] },
  { n: '斯特拉斯堡', d: '5/18', lon: 7.75, lat: 48.6, cc: 'fr', go: ['strasbourg'] },
  { n: '科爾馬酒鄉', d: '5/19–5/20', lon: 7.2, lat: 48.0, cc: 'fr', go: ['villages', 'colmar'] },
  { n: '巴黎', d: '5/21–5/24', lon: 2.35, lat: 48.8, cc: 'fr', go: ['versailles', 'paris', 'eiffel', 'louvre', 'montmartre'] },
  { n: '倫敦', d: '5/25–5/29', lon: -.12, lat: 51.45, cc: 'uk', go: ['britishmuseum', 'westminster', 'tower', 'portobello'] },
  { n: '劍橋', d: '5/28', lon: .16, lat: 52.25, cc: 'uk', go: ['cambridge'] },
];
const TOP = { Netherlands: '#e8b183', Belgium: '#e6d08a', Luxembourg: '#8cc9de', France: '#a9bfe4', 'United Kingdom': '#e2a3a0' };
export const cams = [[[0, 84, 80], [4, 0, -1]]];
export const opt = { fog: 900, bound: 70, max: 300, shadow: 74 };
export function build(s, k, p, geo) {
  s.ground = 1; const kk = s.k;
  s.water([[[-520, 400], [520, 400], [520, -520], [-520, -520]]], 0, { c: 0x2f7299, d: .35, size: 7 });
  for (const [name, polys] of Object.entries(geo)) for (const [f] of polys) { const pts = []; for (let i = 0; i < f.length; i += 2) { const [x, z] = XY(f[i], f[i + 1]); pts.push(new THREE.Vector2(x, -z)); } if (pts.length < 4) continue; const hot = TOP[name], h = hot ? 1 : .55, g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: h, bevelEnabled: false }).rotateX(-HP); k.at(0, 0, 0, 0, q => q.put(g, 'plain', hot || '#d9d5c6')); }
  const at = h => XY(h.lon, h.lat), H = HUBS.map(at), Y = 1;
  // 小地標
  windmill(s, H[0][0] + 1.6, H[0][1], { ry: .3, h: 3.6, r: 1.25, base: 1, sail: 2.9, deck: 0, y: Y });
  k.at(H[0][0] - 1.2, Y, H[0][1] + .6, .2, q => { for (let i = 0; i < 4; i++) { const c = ['#7d5043', '#b08c6c', '#4f4b48', '#94634d'][i]; q.box(.8, 2.4, 1, -1.3 + i * .82, 0, 0, c, 'plain', 0); q.prism(.8, .7, 1, -1.3 + i * .82, 2.4, 0, '#6b3a2c', 'plain'); for (let j = 0; j < 6; j++) q.box(.16, .3, .04, -1.5 + i * .82 + (j % 2) * .38, .35 + Math.floor(j / 2) * .7, .51, '#f7f3e6', 'plain', 0); } });
  k.at(H[1][0], Y, H[1][1], 0, q => { q.beam([-.4, 0, 0], [.2, 2.8, 0], .3, '#e9f1f5'); q.beam([.2, 2.8, 0], [.7, 4.6, 0], .26, '#e9f1f5'); q.box(6, .16, .7, 0, .9, 0, '#8fa3ad', 'plain', 0); for (let i = 0; i < 6; i++) q.bar([.6, 4.4, 0], [-2.8 + i * .42, 1, 0], .03, '#fff', 'plain', 3); for (let i = 0; i < 3; i++) q.tilt(-2.4 + i * 1, 1.5, 1.6, .95, 0, .78, u => u.box(.8, .8, .8, 0, -.4, 0, '#f2c62e', 'plain', 0)); for (let i = 0; i < 3; i++) q.cyl(.1, .14, .9, -2.4 + i, 0, 1.6, '#8a8a80', 'plain', 6); });
  k.at(H[2][0], Y, H[2][1], .2, q => { q.box(3.4, 1.2, 1.4, 0, 0, 0, '#b0704e', 'plain'); q.hip(3.4, .7, 1.4, 0, 1.2, 0, '#6b3a2c', 'plain', .8, .1); q.box(1.1, 3.4, 1.1, 0, 0, .1, '#b87f58', 'plain'); q.cyl(.5, .6, 1.4, 0, 3.4, .1, '#c08a62', 'plain', 8); q.clock(.34, 0, 2.7, .67); });
  k.at(H[3][0] + .3, Y, H[3][1] + .6, 0, q => { q.cyl(1.1, 1.2, 1.3, 0, 0, 0, '#a09a8c', 'plain', 12); q.box(1, 2.4, 1, 0, 0, 0, '#aaa495', 'plain'); q.crenel(1, 1, 0, 2.4, 0, '#aaa495'); });
  k.at(H[4][0], Y, H[4][1], .5, q => { const P = [[0, .7, 0], [0, 4.7, 0]]; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; P.push([Math.cos(a) * 1.7, 2, Math.sin(a) * 1.7], [Math.cos(a + 1.05) * 1.7, 3.4, Math.sin(a + 1.05) * 1.7]); } P.push([0, 2.7, 0]); P.forEach((a, i) => { q.sph(.62, ...a, '#e3eaee', 'metal', 1, 18); P.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 2.3) q.bar(a, b, .12, '#cfd8dd', 'metal', 6); }); }); });
  k.at(H[5][0], Y, H[5][1], .2, q => { q.box(3.6, 1, 1.8, 0, 0, 0, '#c9b48a', 'plain'); q.cyl(.6, .66, 2.6, -1.5, 0, .3, '#c9b48a', 'plain', 12); q.cone(.8, 1.3, -1.5, 2.6, .3, '#4f5b66', 'plain', 12); q.cyl(.5, .55, 2, 1.4, 0, .3, '#d2bf98', 'plain', 12); q.cone(.7, 1.2, 1.4, 2, .3, '#4f5b66', 'plain', 12); q.box(1.6, 1.6, 1.2, 0, .6, 0, '#d9c8a4', 'plain'); q.hip(1.8, .9, 1.4, 0, 2.2, 0, '#4f5b66', 'plain', .4, .2); });
  k.at(H[6][0], Y, H[6][1], -.3, q => { const c = '#c98472'; q.box(1.5, 1.7, 3, 0, 0, -1.2, c, 'plain'); q.at(0, 1.7, -1.2, 0, u => u.prism(1.6, 1, 3, 0, 0, 0, '#5a8a7a', 'plain')); q.box(2.2, 2.9, .9, 0, 0, .7, c, 'plain'); q.box(.9, 1.8, .9, -.6, 2.9, .7, c, 'plain'); q.cone(.5, 2.2, -.6, 4.7, .7, c, 'plain', 8); q.put(new THREE.CircleGeometry(.5, 18).toNonIndexed().translate(0, 2, 1.17), 'plain', '#7b3a6a'); });
  k.at(H[7][0], Y, H[7][1] + .3, -.2, q => { for (let i = 0; i < 4; i++) { const c = ['#e6c878', '#d98a72', '#9fbccc', '#b9cf9a'][i], x = -1.8 + i * 1.15; q.box(1, 1.5, 1.2, x, 0, 0, c, 'plain'); q.at(x, 1.5, 0, 0, u => u.prism(1.2, 1.1, 1.3, 0, 0, 0, '#a5442c', 'plain')); for (const y of [.5, 1.1]) q.box(1.02, .07, .04, x, y, .61, '#4a2e1a', 'plain', 0); q.beam([x - .4, .5, .62], [x + .4, 1.1, .62], .07, '#4a2e1a', 'plain'); } for (let i = 0; i < 12; i++) q.box(1.6, .22, .16, 1.2 + (i % 2) * 1.9, 0, 1.4 + Math.floor(i / 2) * .36, '#6f9a45', 'plain', 0); });
  k.at(H[8][0], Y, H[8][1], .4, q => tower(q, 9.5, true));
  k.at(H[9][0], Y, H[9][1], .3, q => { const c = '#cfb27c'; q.box(3.4, 1.2, 1, -1.6, 0, 0, c, 'plain'); q.box(1, 4.2, 1, .8, 0, 0, c, 'plain'); q.box(1.2, 1.2, 1.2, .8, 4.2, 0, '#dcc48e', 'plain'); for (let a = 0; a < 4; a++) q.at(.8, 0, 0, a * HP, u => u.clock(.42, 0, 4.8, .62)); q.hip(1.2, 1.5, 1.2, .8, 5.4, 0, '#4f5b56', 'plain', .1, .1); });
  const eye = s.dyn(H[9][0] + 3.6, Y + 1.9, H[9][1] + .6, .3, q => { q.tor(1.7, .07, 0, 0, 0, '#f4f6f7', 'plain'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; q.bar([0, 0, 0], [Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0], .02, '#f4f6f7', 'plain', 3); q.sph(.13, Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0, '#8fc4d8', 'plain', 1, 7); } }); s.spin(eye, 'z', .3);
  k.at(H[10][0], Y, H[10][1], .2, q => { const c = '#e2d6b6'; q.box(3.6, 1.8, 1.1, 0, 0, 0, c, 'plain'); for (const x of [-1.8, 1.8]) for (const z of [-.5, .5]) { q.cyl(.17, .17, 2.6, x, 0, z, c, 'plain', 8); q.cone(.17, .5, x, 2.6, z, c, 'plain', 8); } for (let i = 0; i < 6; i++) q.box(.32, 1.1, .04, -1.4 + i * .56, .5, .56, '#4a5a8a', 'plain', 0); });
  // 路線
  const seg = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10]], R = seg.map(([a, b]) => { const A = H[a], B = H[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]), bend = a === 8 ? -3 : a === 7 ? 3.4 : L * .1, nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L, P = []; for (let i = 0; i <= 14; i++) { const t = i / 14, m = Math.sin(t * PI) * bend; P.push([A[0] + (B[0] - A[0]) * t + nx * m, Y + .24, A[1] + (B[1] - A[1]) * t + nz * m]); } return P; });
  R.forEach(P => { k.tube(P, .19, '#1f3f8f', 'gloss', 28, 6); }); H.forEach(([x, z], i) => { k.cyl(1, 1, .12, x, Y, z + 2.6, '#fff', 'gloss', 22); k.cyl(.7, .7, .16, x, Y, z + 2.6, ['#e8641b', '#e8641b', '#d9a400', '#d9a400', '#d9a400', '#2a9fd0', '#2f55c4', '#2f55c4', '#2f55c4', '#c4253a', '#c4253a'][i], 'gloss', 22); s.hit(x, 3.4, z, 2.7, HUBS[i].n, () => s.onHub?.(i)); });
  const line = R.flatMap((P, i) => i ? P.slice(1) : P).map(q => [q[0], q[2], Y + .5]); const cars = [0, 1, 2, 3].map(i => s.dyn(0, Y + .5, 0, 0, q => { q.box(.62, .6, 1.5, 0, 0, 0, i ? '#ffc917' : '#1f3f8f', 'gloss', 0); q.box(.64, .2, 1.2, 0, .26, 0, '#22303a', 'plain', 0); q.box(.5, .06, 1.4, 0, .6, 0, '#f4f6f7', 'plain', 0); if (!i) q.box(.5, .4, .5, 0, 0, .9, '#ffc917', 'gloss', 0); })); const ms = cars.map((g, i) => s.mover(g, line, 2.6, { u: .3 - i * .0098, wrap: 1 }));
  const plane = s.dyn(60, 16, -40, 0, q => { q.tilt(0, 0, 0, HP, 0, 0, u => { u.cyl(.34, .3, 4, 0, -2, 0, '#fff', 'gloss', 14); u.cone(.34, .7, 0, 2, 0, '#fff', 'gloss', 14); }); q.sph(.34, 0, 0, 2.2, '#fff', 'gloss', 1, 12); for (const sd of [-1, 1]) { q.at(sd * 1.4, 0, -.1, sd * .4, u => u.box(2.7, .06, .7, 0, 0, 0, '#dfe5ea', 'gloss', 0)); q.cyl(.16, .16, .1, sd * 1.1, -.3, .2, '#1f8a5a'); q.tilt(sd * 1.1, -.24, 0, HP, 0, 0, u => u.cyl(.15, .15, .7, 0, 0, 0, '#1f8a5a', 'gloss', 10)); q.box(1, .05, .4, sd * .5, .1, -1.8, '#dfe5ea', 'gloss', 0); } q.box(.06, 1, .6, 0, .2, -1.7, '#1f8a5a', 'gloss', 0); }); s.mover(plane, [[96, -76, 26], [60, -60, 20], [H[0][0] + 5, H[0][1] - 5, 8], [-10, -58, 14], [H[9][0], H[9][1] - 9, 9], [-30, -70, 18], [50, -92, 26]], 7, { loop: 1 });
  const ferry = s.dyn(0, 0, 0, 0, q => { q.hull(2.4, .8, .4, '#fff', { rim: '#1f3f8f', deck: .3 }); q.box(.5, .4, 1.2, 0, .3, 0, '#fff', 'gloss', 0); }); s.mover(ferry, [[-22, -12], [-12, -20], [-2, -38], [-10, -30]], .8, { loop: 1 });
  s.act('train', '列車加速', () => { const f = ms[0].speed > 4; ms.forEach(m => m.speed = f ? 2.6 : 7); s.sfx('train'); }); s.trainSeg = () => ms[0].u;
}
