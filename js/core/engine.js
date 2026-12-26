// 渲染核心：天空、日照、天氣、後製、鏡頭與點擊
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/three/addons/controls/OrbitControls.js';
import { EffectComposer } from '../../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from '../../vendor/three/addons/postprocessing/FXAAPass.js';
import { initMaterials, setNight, SW, SWW, MAT } from './kit.js';
import { Physics } from './physics.js';
const gsap = window.gsap, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

const SKY = { uniforms: { sun: { value: new THREE.Vector3() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, cloud: { value: .4 }, cc: { value: new THREE.Color() }, night: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sun,zen,hor,glow,cc;uniform float cloud,night;
  float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,zen,pow(y,.55));float m=max(dot(v,sun),0.);c+=glow*(pow(m,6.)*.22+pow(m,60.)*.5);c+=vec3(1.,.95,.85)*pow(m,2200.)*14.*(1.-cloud*.6)*(1.-night);
  if(v.y>.015){vec3 p=vec3(v.xz/(v.y+.18)*1.5,3.7);float f=fbm(p+fbm(p*1.7)*.5);float k=smoothstep(1.-cloud-.16,1.-cloud+.24,f)*smoothstep(.015,.14,v.y);float sh=fbm(p*1.6+sun*.5);vec3 q=mix(cc*.62,cc*1.12,smoothstep(.25,.75,sh+m*.25));c=mix(c,q,k*.92);}
  if(night>.3){vec3 s=floor(v*190.);float st=step(.9965,h(s))*smoothstep(.34,.06,length(fract(v*190.)-.5));c+=st*night*1.5*step(.02,v.y);}
  if(v.y<0.)c=mix(hor,hor*.55,min(1.,-v.y*3.));gl_FragColor=vec4(c,1.);}` };

export class Engine {
  constructor(canvas, q) {
    this.canvas = canvas; this.q = q; this.hour = 10; this.weather = 'clear'; this.sunDir = new THREE.Vector3(.4, .7, .3); this.inset = { l: 0, r: 0, t: 0, b: 0 };
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xcfd9e2, 110, 460); this.cam = new THREE.PerspectiveCamera(42, 1, .15, 1600); this.cam.position.set(60, 50, 80);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar([1024, 2048, 3072][q]); s.bias = -.0004; s.normalBias = .06; s.radius = 2.4; this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x887766, .5); this.scene.add(this.hemi);
    initMaterials(); this.skyM = new THREE.ShaderMaterial({ ...SKY, uniforms: THREE.UniformsUtils.clone(SKY.uniforms) }); this.skyS = new THREE.Scene(); this.skyS.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.skyM)); this.cubeRT = new THREE.WebGLCubeRenderTarget(q > 0 ? 768 : 384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cubeCam = new THREE.CubeCamera(.1, 100, this.cubeRT); this.pm = new THREE.PMREMGenerator(R); this.scene.background = this.cubeRT.texture;
    const C = this.ctl = new OrbitControls(this.cam, canvas); C.enableDamping = true; C.dampingFactor = .08; C.maxPolarAngle = 2.2; C.minDistance = 3; C.maxDistance = 190; C.zoomSpeed = .9; C.screenSpacePanning = false; C.addEventListener('start', () => { this.stopFly(); this.idle = false; this.onUser?.(); });
    this.composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q > 1 ? 4 : 0 })); this.composer.addPass(this.rp = new RenderPass(this.scene, this.cam)); if (q > 0) { this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .6, 1.15); this.composer.addPass(this.bloom); } this.composer.addPass(new OutputPass()); if (q < 2) this.composer.addPass(new FXAAPass());
    this.rain(); this.scale = 1; this.ft = []; this.fr = 0; this.last = 0; this.pointer(); addEventListener('resize', () => this.resize()); this.resize(); this.setEnv({}); this.run = this.run.bind(this); this.fixed = new URLSearchParams(location.search).has('fix');
  }
  start() { requestAnimationFrame(this.run); }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, [1, 1.25, 2][this.q]) * this.scale; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.cam.aspect = w / h; this.applyInset(); }
  applyInset() { const w = innerWidth, h = innerHeight, i = this.inset, dx = (i.r - i.l) / 2, dy = (i.b - i.t) / 2; if (dx || dy) this.cam.setViewOffset(w, h, dx, dy, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  setInset(o) { const i = this.inset; gsap.to(i, { ...o, duration: .6, ease: 'power2.out', overwrite: true, onUpdate: () => this.applyInset() }); }
  /* ── 時間與天氣 ── */
  setEnv({ hour, weather }) {
    if (hour != null) this.hour = hour; if (weather) this.weather = weather; const H = this.hour, W = this.weather, el = Math.sin((H - 5.8) / 15.6 * Math.PI) * 1.02, az = lerp(-1.9, 1.9, (H - 5.8) / 15.6), day = ss(-.06, .3, el), dusk = ss(-.2, .05, el) * (1 - ss(.08, .42, el)), night = 1 - ss(-.08, .16, el), cl = W === 'clear' ? .44 : W === 'cloud' ? .66 : .82, gl = W === 'clear' ? 1 : W === 'cloud' ? .55 : .28, U = this.skyM.uniforms;
    const e = Math.max(.1, el); this.sunDir.set(Math.sin(az) * Math.cos(Math.asin(Math.min(.98, e))), e * .95, Math.cos(az) * .62 + .25).normalize(); if (this.data?.sunFlip) this.sunDir.z *= -1; U.sun.value.copy(this.sunDir); U.night.value = night; U.cloud.value = cl;
    const mix = (d, k, n) => new THREE.Color(d).lerp(new THREE.Color(k), dusk).lerp(new THREE.Color(n), night * (1 - dusk * .55)); const grey = new THREE.Color('#aab4bd').multiplyScalar(.25 + day * .75), gk = W === 'rain' ? .75 : W === 'cloud' ? .4 : 0;
    U.zen.value.copy(mix('#2f6fb8', '#4a5f96', '#070d20')).lerp(grey, gk); U.hor.value.copy(mix('#bcd6ea', '#f0b48a', '#1a2440')).lerp(grey, gk); U.glow.value.copy(mix('#fff0cf', '#ff9a50', '#223058')).multiplyScalar(gl); U.cc.value.copy(mix('#ffffff', '#ffc6a0', '#1c2540')).lerp(grey, gk * .8);
    const R = this.renderer; R.toneMapping = THREE.NoToneMapping; this.cubeCam.update(R, this.skyS); R.toneMapping = THREE.ACESFilmicToneMapping; this.envRT?.dispose(); this.envRT = this.pm.fromCubemap(this.cubeRT.texture); this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = lerp(1.15, .72, day) * (W === 'clear' ? 1 : 1.12) + night * .55;
    this.sun.color.copy(mix('#fff3dd', '#ffa866', '#8ba4e0')); this.sun.intensity = lerp(.55, 3.5, day) * gl; this.hemi.intensity = .34 + night * .3; this.scene.fog.color.copy(U.hor.value).multiplyScalar(.92); this.scene.fog.near = W === 'rain' ? 45 : 110; this.scene.fog.far = (this.data?.fog || 460) * (W === 'rain' ? .62 : 1); R.toneMappingExposure = lerp(1.25, .98, day);
    this.night = night; const nw = Math.max(night, W === 'rain' ? .3 : 0); setNight(nw); this.stage?.setNight(nw); if (this.stage?.waterU) { this.stage.waterU.sunColor.value.copy(this.sun.color).multiplyScalar(.5 * gl * (day * .9 + .1)); this.stage.waterU.sunDirection.value.copy(this.sunDir); } if (this.bloom) this.bloom.strength = .1 + night * .42; this.rainM.visible = W === 'rain'; SWW.value = W === 'rain' ? 2 : 1; this.shadowNow = 3;
  }
  rain() { const n = 2600, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = Math.random() * 60 - 30, y = Math.random() * 30, z = Math.random() * 60 - 30; p.set([x, y, z, x + .04, y + .75, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.rainT = { value: 0 }; this.rainC = { value: new THREE.Vector3() }; this.rainM = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.rainT, c: this.rainC }, vertexShader: 'uniform float t;uniform vec3 c;void main(){vec3 p=position;float top=step(.5,fract(float(gl_VertexID)*.5));p.y-=top*.75;p.y=mod(p.y-t*22.-c.y,30.)-12.+top*.75;p.xz=mod(p.xz-c.xz,60.)-30.;gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.78,.84,.9,.34);}' })); this.rainM.frustumCulled = false; this.rainM.visible = false; this.scene.add(this.rainM); }
  /* ── 換景 ── */
  setStage(st) { this.physics?.dispose(); this.physics = null; if (this.stage) { this.scene.remove(this.stage.group); this.stage.dispose(); } this.stage = st; this.data = st.data; this.scene.add(st.group); this.ctl.maxDistance = st.data.max || 190; if (st.props.length) this.physics = new Physics(this, st); }
  fit(p, t) { const a = this.cam.aspect * (1 - (this.inset.l + this.inset.r) / innerWidth) / (1 - (this.inset.b + this.inset.t) / innerHeight), k = a < 1.35 ? Math.min(2.1, Math.pow(1.35 / a, .72)) : 1; /* 窄螢幕先放大視角，超出的部分才後退，避免鏡頭退進建築物 */ const far = this.data?.id === 'map', f = far ? 1 : Math.min(1.7, k), r = far ? Math.min(2.9, Math.pow(1.5 / Math.min(1.5, a), a < 1 ? 2 : 1.5)) : k / f; this.fov = 2 * Math.atan(Math.tan(21 * Math.PI / 180) * f) * 180 / Math.PI; return [t[0] + (p[0] - t[0]) * r, t[1] + (p[1] - t[1]) * r, t[2] + (p[2] - t[2]) * r]; }
  stopFly() { this.fly_?.kill(); this.fly_ = null; }
  look(p, t, dur = 2.6, drift = true) {
    this.stopFly(); this.walkOff(); const P = this.fit(p, t), c = this.cam.position, g = this.ctl.target, a = { u: 0 }, A = c.clone(), G = g.clone(), D = Math.hypot(P[0] - A.x, P[2] - A.z), up = Math.min(24, D * .16); this.idle = false;
    const F = this.cam.fov, set = u => { this.cam.fov = lerp(F, this.fov, u); this.cam.updateProjectionMatrix(); c.set(lerp(A.x, P[0], u), lerp(A.y, P[1], u) + Math.sin(u * Math.PI) * up, lerp(A.z, P[2], u)); g.set(lerp(G.x, t[0], u), lerp(G.y, t[1], u), lerp(G.z, t[2], u)); };
    if (!dur) { set(1); this.ctl.update(); this.idle = drift; this.shadowNow = 3; return; } this.fly_ = gsap.to(a, { u: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => set(a.u), onComplete: () => { this.fly_ = null; this.idle = drift; } });
  }
  /* ── 步行視角：拖曳轉頭，點地面前進 ── */
  walkOn(x, z) { this.stopFly(); this.idle = false; this.walk = true; this.ctl.enabled = false; const t = this.ctl.target; this.yaw = Math.atan2(t.x - x, t.z - z); this.pitch = 0; const y = this.groundAt(x, z); gsap.to(this.cam.position, { x, y: y + 1.68, z, duration: 1.4, ease: 'power2.inOut' }); }
  walkOff() { if (!this.walk) return; this.walk = false; this.ctl.enabled = true; const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.ctl.target.copy(this.cam.position).addScaledVector(d, 12); this.onWalk?.(false); }
  groundAt(x, z) { const r = new THREE.Raycaster(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0)); r.ray.origin.y = (this.stage.ground || 0) + 3.2; const h = r.intersectObjects(this.stage.static, false)[0]; return h ? h.point.y : this.stage.ground || 0; }
  stepTo(p) { const c = this.cam.position, dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz), k = Math.min(1, 14 / L); gsap.to(c, { x: c.x + dx * k, z: c.z + dz * k, y: p.y + 1.68, duration: Math.min(2.6, .5 + L * k * .16), ease: 'power1.inOut' }); }
  /* ── 指標 ── */
  pointer() {
    const el = this.canvas; let d = null; const ray = this.ray = new THREE.Raycaster(), v = new THREE.Vector2(); const cast = e => { v.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(v, this.cam); return ray.ray; };
    el.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, mv: 0 }; if (e.isPrimary && this.physics?.grab(cast(e))) { d.g = true; this.ctl.enabled = false; el.setPointerCapture(e.pointerId); } if (!e.isPrimary) d.multi = true; });
    el.addEventListener('pointermove', e => { if (d && d.id === e.pointerId) { const dx = e.clientX - d.x, dy = e.clientY - d.y; d.mv += Math.abs(dx) + Math.abs(dy); if (d.g) this.physics.drag(cast(e)); else if (this.walk) { this.yaw += dx * .0042; this.pitch = Math.max(-1, Math.min(1, this.pitch + dy * .0036)); } d.x = e.clientX; d.y = e.clientY; } else if (!d && e.pointerType === 'mouse') { this.hoverE = e; } });
    const up = e => { if (!d || d.id !== e.pointerId) return; const D = d; d = null; if (D.g) { this.physics?.drop(); this.ctl.enabled = !this.walk; if (D.mv < 6) this.physics?.kick(cast(e)); return; } if (D.mv < 9 && performance.now() - D.t < 500 && !D.multi && e.type === 'pointerup') this.tap(cast(e), e); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    this.cast = cast;
  }
  probe(ray) { // 找出最近的可互動目標
    const S = this.stage; if (!S) return null; let best = null, D = 1e9; const c = new THREE.Vector3(); for (const h of S.hits) { if (h.g) { h.g.getWorldPosition(c); c.y += h.oy; } else c.copy(h.c); const d = c.clone().sub(ray.origin).dot(ray.direction); if (d > 0 && ray.distanceToPoint(c) < h.r && d < D) { D = d; best = { hit: h, d, at: c.clone() }; } } const p = S.people.pick(ray, 90); if (p && p.d < D + 2) best = { person: p.p, d: p.d }; return best;
  }
  tap(ray, e) { if (this.onTap?.(e)) return; const b = this.probe(ray); if (b?.person) { const p = b.person; p.busy = this.stage.time + 4.5; p.faceTo = Math.atan2(this.cam.position.x - p.x, this.cam.position.z - p.z); this.onPerson?.(p); return; } if (b?.hit) { b.hit.fn?.(); this.onHit?.(b.hit); return; } if (this.walk) { const h = this.ray.intersectObjects(this.stage.static, false).find(h => h.face.normal.y > .5); if (h) this.stepTo(h.point); } }
  /* ── 主迴圈 ── */
  run(now) { requestAnimationFrame(this.run); if (document.hidden || this.hold) return; const dt = Math.min(.06, (now - this.last) / 1000 || .016); this.adapt(now - this.last); this.last = now; this.frame(dt); }
  adapt(ms) { if (this.fixed || ms > 400 || ms <= 0) return; this.ft.push(ms); if (this.ft.length < 50) return; const a = this.ft.slice().sort((x, y) => x - y)[25]; this.ft = []; this.fps = 1000 / a; const s = this.scale; if (a > 40 && s > .6) this.scale = Math.max(.6, s - .12); else if (a < 18 && s < 1) this.scale = Math.min(1, s + .06); if (s !== this.scale) this.resize(); }
  frame(dt) {
    this.fr++; SW.value += dt; const S = this.stage; S?.update(dt); this.physics?.step(dt); if (this.idle && this.drift !== false) { const c = this.cam.position, t = this.ctl.target, a = Math.sin(performance.now() / 9000) * .00055 * (dt * 60), x = c.x - t.x, z = c.z - t.z; c.x = t.x + x * Math.cos(a) - z * Math.sin(a); c.z = t.z + x * Math.sin(a) + z * Math.cos(a); }
    if (this.walk) { this.cam.rotation.set(0, 0, 0); this.cam.lookAt(this.cam.position.x + Math.sin(this.yaw) * Math.cos(this.pitch), this.cam.position.y + Math.sin(this.pitch), this.cam.position.z + Math.cos(this.yaw) * Math.cos(this.pitch)); } else { const T = this.ctl.target, m = S?.data.bound || 90; T.x = Math.max(-m, Math.min(m, T.x)); T.z = Math.max(-m, Math.min(m, T.z)); const lo = S?.low ?? 0; T.y = Math.max(lo, Math.min(70, T.y)); this.ctl.update(); if (this.cam.position.y < lo + .7) { this.cam.position.y = lo + .7; this.cam.lookAt(T); } }
    if (this.fr % 3 === 0 || this.shadowNow > 0) { const c = this.walk ? this.cam.position : this.ctl.target, r = S?.data.shadow || Math.min(80, Math.max(26, this.cam.position.distanceTo(this.ctl.target) * .95)), s = this.sun.shadow.camera; if (Math.abs(s.right - r) > r * .12 || this.shadowNow > 0) { s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 1; s.far = 330; s.updateProjectionMatrix(); this.sr = r; } const g = (this.sr || r) / 512, x = Math.round(c.x / g) * g, z = Math.round(c.z / g) * g; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.sunDir, 160); this.renderer.shadowMap.needsUpdate = true; this.shadowNow = Math.max(0, (this.shadowNow || 0) - 1); }
    if (this.rainM.visible) { this.rainT.value += dt; this.rainC.value.copy(this.cam.position); } if (S?.waterU) { const h = Math.abs(this.cam.position.y - S.waterY); S.waterU.distortionScale.value = S.wdist * Math.min(3, .5 + h * .03); }
    this.onFrame?.(dt); this.composer.render(dt); if (this.hoverE && this.fr % 6 === 0) { const b = this.probe(this.cast(this.hoverE)) || this.physics?.peek(this.ray.ray); this.canvas.style.cursor = b ? 'pointer' : 'grab'; this.onHover?.(b, this.hoverE); this.hoverE = null; }
  }
  still() { const s = this.scale; this.composer.render(0); return new Promise(r => this.canvas.toBlob(r, 'image/jpeg', .92)); }
}
