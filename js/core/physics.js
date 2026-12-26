// Rapier 物理：可拖、可丟、可踢的小物
import * as THREE from 'three';
let RAPIER = null;
const TYPES = {
  cheese: { s: ['cyl', .34, .11], f: k => { k.cyl(.34, .34, .22, 0, -.11, 0, '#e9b52e', 'gloss', 22); k.cyl(.25, .25, .225, 0, -.1125, 0, '#d98f1f', 'gloss', 22); }, m: 6 },
  barrel: { s: ['cyl', .36, .45], f: k => { k.lathe([[0, -.45], [.3, -.45], [.36, -.2], [.37, 0], [.36, .2], [.3, .45], [0, .45]], 0, 0, 0, '#8a5b34', 'wood', 16); for (const y of [-.32, -.14, .14, .32]) k.tor(.355 - Math.abs(y) * .1, .018, 0, y, 0, '#3b3b3b', 'metal', Math.PI / 2, 0, 6.283, 20); }, m: 9 },
  crate: { s: ['box', .32, .24, .26], f: k => { k.box(.64, .48, .52, 0, -.24, 0, '#b98a55', 'wood', 0); for (const s of [-1, 1]) { k.box(.68, .06, .56, 0, s * .2 - .03, 0, '#8f6638', 'wood', 0); } }, m: 5 },
  clog: { s: ['box', .13, .09, .2], f: k => { k.sph(.13, 0, 0, .09, '#f0b92c', 'gloss', .75, 12); k.box(.2, .14, .24, 0, -.09, -.06, '#f0b92c', 'gloss', 0); k.box(.13, .05, .16, 0, .02, -.08, '#5b3a1c', 'plain', 0); k.box(.06, .02, .06, 0, .085, .1, '#d6342c', 'gloss', 0); }, m: 1 },
  ball: { s: ['ball', .22], f: k => { k.sph(.22, 0, 0, 0, '#f4f4f0', 'gloss', 1, 18); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) k.sph(.09, x * .145, y * .145, z * .145, '#20242a', 'gloss', 1, 8); }, m: .6, b: .7 },
  apple: { s: ['ball', .13], f: k => { k.sph(.13, 0, 0, 0, '#c8302a', 'gloss', .92, 12); k.cyl(.012, .012, .08, 0, .1, 0, '#5b3a1c'); }, m: .3, b: .35 },
  choco: { s: ['box', .24, .07, .17], f: k => { k.box(.48, .14, .34, 0, -.07, 0, '#4b2416', 'gloss', 0); k.box(.5, .03, .05, 0, .045, 0, '#e2b13c', 'gold', 0); k.box(.05, .03, .36, 0, .046, 0, '#e2b13c', 'gold', 0); }, m: .6 },
  case: { s: ['box', .28, .4, .16], f: k => { k.box(.56, .78, .32, 0, -.4, 0, '#2f6db0', 'gloss', 0); for (let i = -2; i <= 2; i++) k.box(.03, .7, .34, i * .11, -.36, 0, '#24588f', 'gloss', 0); k.box(.26, .03, .03, 0, .5, -.1, '#ccc', 'metal', 0); for (const s of [-.11, .11]) k.box(.02, .14, .02, s, .37, -.1, '#ccc', 'metal', 0); }, m: 4 },
  pot: { s: ['cyl', .2, .17], f: k => { k.cyl(.2, .14, .34, 0, -.17, 0, '#e9eef6', 'gloss', 16); k.tor(.17, .018, 0, .02, 0, '#1f4fa0', 'gloss', 1.57); for (let i = 0; i < 7; i++) { const a = i * .9; k.cyl(.01, .012, .34, Math.cos(a) * .09, .15, Math.sin(a) * .09, '#4d8a3a'); k.sph(.055, Math.cos(a) * .09, .52, Math.sin(a) * .09, ['#d6342c', '#f0b92c', '#b05cc0'][i % 3], 'soft', 1.3, 7); } }, m: 2 },
  book: { s: ['box', .16, .04, .22], f: k => { k.box(.32, .08, .44, 0, -.04, 0, '#7a2230', 'plain', 0); k.box(.3, .06, .43, .015, -.03, .01, '#efe6cf', 'plain', 0); }, m: .7 },
};
export class Physics {
  constructor(E, st) { this.E = E; this.st = st; this.ready = false; this.items = []; this.init(); }
  async init() {
    try { if (!RAPIER) { const m = await import('../../vendor/rapier.min.js'); RAPIER = m.default?.init ? m.default : m; await RAPIER.init(); } } catch (e) { console.warn('物理引擎未載入', e); } if (this.dead) return;
    const st = this.st, g = st.ground || 0; if (RAPIER) { this.w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.w.createCollider(RAPIER.ColliderDesc.cuboid(300, .5, 300).setTranslation(0, g - .5, 0).setFriction(.9)); for (const [w, h, d, x, y, z, ry] of st.colliders) this.w.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) })); }
    for (const p of st.props) { const T = TYPES[p.type]; const o = st.dyn(p.x, p.y, p.z, p.ry || 0, T.f), it = { g: o, T, p, home: [p.x, p.y, p.z], q: o.quaternion.clone() }; if (p.lay) o.rotation.x = Math.PI / 2; it.q = o.quaternion.clone(); if (this.w) { const b = it.b = this.w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(o.quaternion).setLinearDamping(.15).setAngularDamping(.35).setCanSleep(true)); const s = T.s, c = s[0] === 'cyl' ? RAPIER.ColliderDesc.cylinder(s[2], s[1]) : s[0] === 'ball' ? RAPIER.ColliderDesc.ball(s[1]) : RAPIER.ColliderDesc.cuboid(s[1], s[2], s[3]); this.w.createCollider(c.setMass(T.m).setRestitution(T.b || .15).setFriction(.8), b); } this.items.push(it); }
    this.ready = true; E_shadow(this.E);
  }
  find(ray) { if (!this.ready) return null; let b = null, D = 60; const c = new THREE.Vector3(); for (const i of this.items) { c.copy(i.g.position); const d = c.clone().sub(ray.origin).dot(ray.direction); if (d > 0 && d < D && ray.distanceToPoint(c) < Math.max(...i.T.s.slice(1)) * .95 + d * .003) { D = d; b = i; } } return b && { i: b, d: D }; }
  peek(ray) { const f = this.find(ray); return f && { prop: true }; }
  grab(ray) { const f = this.find(ray); if (!f || !f.i.b) return false; this.held = f.i; this.hd = f.d; this.tgt = f.i.g.position.clone(); this.start = this.tgt.clone(); return true; }
  drag(ray) { this.tgt.copy(ray.direction).multiplyScalar(this.hd).add(ray.origin); this.tgt.y = Math.max(this.tgt.y, (this.st.ground || 0) + .4); this.moved = true; }
  drop() { this.held = null; this.moved = false; }
  kick(ray) { const f = this.find(ray); if (!f?.i.b) return; const d = ray.direction, m = f.i.T.m; f.i.b.applyImpulse({ x: d.x * m * 4.2, y: m * 3.4, z: d.z * m * 4.2 }, true); f.i.b.applyTorqueImpulse({ x: d.z * m * .16, y: 0, z: -d.x * m * .16 }, true); this.E.sfx?.('thud'); }
  reset() { for (const i of this.items) if (i.b) { i.b.setTranslation({ x: i.home[0], y: i.home[1], z: i.home[2] }, true); i.b.setRotation(i.q, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); i.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
  shake() { for (const i of this.items) if (i.b) { const m = i.T.m; i.b.applyImpulse({ x: (Math.random() - .5) * m * 4, y: m * (3 + Math.random() * 3), z: (Math.random() - .5) * m * 4 }, true); i.b.applyTorqueImpulse({ x: (Math.random() - .5) * m * .3, y: 0, z: (Math.random() - .5) * m * .3 }, true); } this.E.sfx?.('thud'); }
  step(dt) { if (!this.w) return; if (this.held && this.moved) { const p = this.held.b.translation(), v = this.tgt; this.held.b.setLinvel({ x: (v.x - p.x) * 11, y: (v.y - p.y) * 11, z: (v.z - p.z) * 11 }, true); } this.w.timestep = Math.min(1 / 30, dt); this.w.step(); for (const i of this.items) { const p = i.b.translation(), r = i.b.rotation(); i.g.position.set(p.x, p.y, p.z); i.g.quaternion.set(r.x, r.y, r.z, r.w); if (p.y < -20) { i.b.setTranslation({ x: i.home[0], y: i.home[1], z: i.home[2] }, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); } } }
  dispose() { this.dead = true; this.w?.free?.(); this.w = null; }
}
const E_shadow = E => { E.shadowNow = 3; };
