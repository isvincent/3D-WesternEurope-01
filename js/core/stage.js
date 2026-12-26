// 場景基底：地面、水面、移動物件、顯示器、儀表、點擊互動
import * as THREE from 'three';
import { Water } from '../../vendor/three/addons/objects/Water.js';
import { Kit, MAT } from './kit.js';
import { Crowd } from './people.js';
import { mulberry } from './textures.js';

export class Stage {
  constructor(engine, data) {
    this.engine = engine; this.data = data; this.id = data.id; this.hour = engine.hour; this.seed = [...data.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) & 0xffff; this.r = mulberry(this.seed);
    this.group = new THREE.Group(); this.time = 0; this.ups = []; this.hits = []; this.lampAt = []; this.screens = []; this.meters = []; this.acts = []; this.disp = []; this.props = []; this.colliders = []; this.ground = 0;
    this.k = new Kit(this, this.group); this.people = new Crowd(this); this._sign();
  }
  tick(f) { this.ups.push(f); return this; }
  /* 招牌圖集 */
  _sign() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; this.sc = c; this.sg = c.getContext('2d'); this.sx = this.sy = this.sh = 0; this.sg.fillStyle = '#fff'; this.sg.fillRect(0, 0, 1024, 1024); }
  signUV(text, ratio, o) { const h = o.px || 64, w = Math.min(1020, Math.max(24, Math.round(h * ratio))), g = this.sg; if (this.sx + w > 1023) { this.sx = 0; this.sy += this.sh + 2; this.sh = 0; } const x = this.sx, y = this.sy; if (y + h > 1024) return [0, 0, .01, .01]; this.sx += w + 2; this.sh = Math.max(this.sh, h); g.fillStyle = o.bg || '#1d3557'; g.fillRect(x, y, w, h); if (o.bd) { g.strokeStyle = o.bd; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8); } g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = text.split('\n'), fam = o.font || '"Noto Sans TC","Microsoft JhengHei",sans-serif'; let fs = h / lines.length * .66; g.font = `700 ${fs}px ${fam}`; const mw = Math.max(...lines.map(l => g.measureText(l).width)); if (mw > w * .88) fs *= w * .88 / mw; g.font = `700 ${fs}px ${fam}`; lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h * (i + .5) / lines.length + 1)); if (o.draw) { g.save(); g.translate(x, y); o.draw(g, w, h); g.restore(); } return [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024]; }
  signMat() { if (!this._sm) { const t = new THREE.CanvasTexture(this.sc); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this._sm = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .06 }); this.disp.push(t, this._sm); } return this._sm; }
  /* 動態群組：獨立合併，可移動旋轉 */
  dyn(x, y, z, ry, fn, parent) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; const k = new Kit(this, g); fn(k, g); k.build(); (parent || this.group).add(g); return g; }
  /* 地面 */
  floor(size, c = '#b9b2a4', m = 'cobble', y = 0) { const g = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2); return this.k.at(0, y, 0, 0, k => k.box(size, .3, size, 0, -.3, 0, c, m, 0)); }
  /* 水面：shapes 為 [x,z] 多邊形陣列；可挖洞 */
  water(shapes, y = -.6, o = {}) {
    const S = shapes.map(p => new THREE.Shape(p.map(q => new THREE.Vector2(q[0], -q[1])))); const g = new THREE.ShapeGeometry(S); let w;
    if (this.engine.q > 0) { const s = this.engine.q > 1 ? 768 : 384; w = new Water(g, { textureWidth: s, textureHeight: s, waterNormals: MAT.wNormal, sunDirection: this.engine.sunDir, sunColor: 0xffffff, waterColor: o.c ?? 0x24403c, distortionScale: o.d ?? 1.1, fog: true, clipBias: .02 }); w.material.uniforms.size.value = o.size ?? 2.4; const obr = w.onBeforeRender; let fr = 0; w.onBeforeRender = (...a) => { const E = this.engine; if (E.inMirror) return; if (fr++ % (E.q > 1 ? 1 : 2) && !E.force) return; E.inMirror = true; const sh = this.people.mesh; obr(...a); E.inMirror = false; }; this.waterU = w.material.uniforms; this.disp.push(w.material); this.wdist = o.d ?? 1.1; }
    else { const n = MAT.wNormal.clone(); n.needsUpdate = true; n.repeat.set(.12, .12); const m = new THREE.MeshStandardMaterial({ color: o.c0 ?? o.c ?? 0x3d5f5c, roughness: .12, metalness: .35, normalMap: n, normalScale: new THREE.Vector2(.3, .3) }); w = new THREE.Mesh(g, m); this.tick((t) => { n.offset.set(t * .01, t * .013); }); this.disp.push(m, n); }
    w.rotation.x = -Math.PI / 2; w.position.y = y; this.group.add(w); this.waterMesh = w; this.waterY = y; return w;
  }
  /* 沿曲線移動 */
  mover(g, pts, speed, o = {}) { const cu = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[2] ?? g.position.y, p[1])), !!o.loop, 'centripetal'), L = cu.getLength(), m = { u: o.u ?? this.r(), dir: 1, speed, L, on: true, cu, g }; const a = new THREE.Vector3(), b = new THREE.Vector3(); let yaw = null; this.tick((t, dt) => { if (m.on) { m.u += m.dir * m.speed * dt / L; if (o.loop) m.u = (m.u + 1) % 1; else if (m.u >= 1) { if (o.wrap) m.u = 0; else { m.u = 1; m.dir = -1; } } else if (m.u <= 0) { m.u = 0; m.dir = 1; } } cu.getPointAt(m.u, a); cu.getTangentAt(m.u, b); g.position.set(a.x, a.y + (o.bob ? Math.sin(t * 1.3 + L) * o.bob : 0), a.z); const want = Math.atan2(b.x * m.dir, b.z * m.dir) + (o.back && m.dir < 0 ? Math.PI : 0); if (yaw == null) yaw = want; let d = ((want - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; yaw += d * Math.min(1, dt * 3); g.rotation.y = yaw; if (o.bob) g.rotation.z = Math.sin(t * .9 + L) * .015; }); return m; }
  spin(g, axis, f) { this.tick((t, dt) => { g.rotation[axis] += (typeof f === 'function' ? f() : f) * dt; }); return g; }
  /* 可點擊範圍 */
  hit(x, y, z, r, label, fn) { this.hits.push({ c: new THREE.Vector3(x, y, z), r, label, fn }); return this; }
  hitG(g, r, label, fn, oy = 0) { this.hits.push({ g, oy, r, label, fn }); return this; }
  /* 互動按鈕＋儀表 */
  act(id, label, fn) { this.acts.push({ id, label, fn }); return this; }
  meter(label, unit, min, max, get, o = {}) { this.meters.push({ label, unit, min, max, get, ...o }); return this; }
  /* 場景內顯示器：draw(ctx,w,h,t) */
  screen(w, h, x, y, z, ry, draw, o = {}) { const c = document.createElement('canvas'); c.width = o.px || 512; c.height = Math.round(c.width * h / w); const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); const M = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); M.position.set(x, y, z); M.rotation.y = ry; (o.parent || this.group).add(M); const s = { c, g, t, draw, every: o.every || .5, next: 0 }; this.screens.push(s); this.disp.push(t, m); return M; }
  /* 旅人資訊柱：即時儀表＋發車看板 */
  totem(x, z, ry = 0, y = 0) { this.k.at(x, y, z, ry, k => { k.box(1.5, .18, .7, 0, 0, 0, '#3a4148', 'metal'); k.box(1.36, 2.5, .3, 0, .18, 0, '#14305e', 'gloss'); k.box(1.36, .12, .34, 0, 2.6, 0, '#ffc917', 'gloss', 0); }); const d = this.data; const s = Math.sin(ry), c = Math.cos(ry); this.screen(1.2, 2.2, x + s * .16, y + 1.45, z + c * .16, ry, (g, w, h) => { const E = this.engine; g.fillStyle = '#0d1f3f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc917'; g.fillRect(0, 0, w, h * .1); g.fillStyle = '#0d1f3f'; g.font = `800 ${h * .05}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(d.title.slice(0, 11), w * .05, h * .053); g.fillStyle = '#fff'; g.font = `800 ${h * .13}px sans-serif`; const H = Math.floor(E.hour), M = Math.floor((E.hour % 1) * 60); g.fillText(`${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`, w * .05, h * .2); this.meters.slice(0, 3).forEach((m, i) => { const v = m.get(), Y = h * (.34 + i * .13), p = Math.max(0, Math.min(1, (v - m.min) / (m.max - m.min))); g.font = `600 ${h * .035}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.fillStyle = '#a9c1e6'; g.fillText(m.label, w * .05, Y); g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(`${m.fmt ? m.fmt(v) : (+v).toFixed(m.dp ?? 0)} ${m.unit}`, w * .95, Y); g.textAlign = 'left'; g.fillStyle = '#23407a'; g.fillRect(w * .05, Y + h * .03, w * .9, h * .02); g.fillStyle = '#ffc917'; g.fillRect(w * .05, Y + h * .03, w * .9 * p, h * .02); }); g.fillStyle = '#ffc917'; g.font = `700 ${h * .034}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.fillText('接下來的車', w * .05, h * .74); (d.board || []).slice(0, 4).forEach((b, i) => { const Y = h * (.8 + i * .052), k = (H * 60 + M), n = Math.ceil((k + 1) / b[2]) * b[2] + (b[3] || 0), hh = Math.floor(n / 60) % 24; g.fillStyle = '#fff'; g.font = `600 ${h * .032}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.fillText(`${String(hh).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}  ${b[0]}`, w * .05, Y); g.textAlign = 'right'; g.fillStyle = '#a9c1e6'; g.fillText(b[1], w * .95, Y); g.textAlign = 'left'; }); }, { px: 384, every: 1 }); return this; }
  /* 物理小物（Rapier） */
  prop(type, x, y, z, o = {}) { this.props.push({ type, x, y, z, ...o }); return this; }
  wall(w, h, d, x, y, z, ry = 0) { this.colliders.push([w, h, d, x, y, z, ry]); return this; }
  finish() {
    this.static = this.k.build(); if (this._sm) this._sm.map.needsUpdate = true; this.people.build();
    // 夜燈：挑最多 5 盞真正發光，其餘用自發光
    this.pl = []; const N = Math.min(this.engine.q > 0 ? 4 : 2, this.lampAt.length), v = new THREE.Vector3(); for (let i = 0; i < N; i++) { const a = this.lampAt[Math.floor(i * this.lampAt.length / N)]; v.set(a[0], a[1], a[2]).applyMatrix4(a[3]); const l = new THREE.PointLight(0xffc987, 0, 26, 1.7); l.position.copy(v); this.group.add(l); this.pl.push(l); }
  }
  setNight(n) { this.pl?.forEach(l => { l.intensity = n * 60; l.visible = n > .05; }); }
  update(dt) { this.time += dt; const t = this.time; if (this.waterU) this.waterU.time.value = t * .32; for (const f of this.ups) f(t, dt); this.people.update(dt); for (const s of this.screens) if (t >= s.next) { s.next = t + s.every; s.draw(s.g, s.c.width, s.c.height, t); s.t.needsUpdate = true; } }
  dispose() { this.people.dispose(); this.group.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); this.disp.forEach(d => d.dispose()); if (this.waterU) this.waterU.mirrorSampler.value?.renderTarget?.dispose(); this.waterMesh?.material.dispose?.(); }
}
