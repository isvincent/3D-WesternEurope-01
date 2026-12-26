// 四人西歐 26 天：主程式
import { Engine } from './core/engine.js';
import { Stage } from './core/stage.js';
import * as A from './core/audio.js';
import { SQUAD } from './scenes/common.js';
import * as MAP from './scenes/map.js';
import { PLACES, CC, byId } from './data/places.js';
import { TRIP } from './data/trip.js';
import { panel } from './ui/book.js';
import { icon } from './ui/icons.js';
export const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('eu26.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('eu26.' + k, JSON.stringify(v)); } catch { } } };
const B = document.body, mob = () => innerWidth <= 820 || (innerHeight <= 480 && innerWidth <= 960), land = () => innerHeight <= 480 && innerWidth <= 960;
const cache = {}, visited = new Set(store.get('seen', [])); let E, st = null, cur = null, stop = 0, tab = '解說', auto = false, playing = false, busy = false, geo = null, spans = [], userEnv = false, token = 0;
Object.assign(A.snd, store.get('snd', { voice: true, rate: 1, music: .5 }));
export const state = { get cur() { return cur; }, visited, get q() { return E.q; }, snd: A.snd };

/* ── 圖示與按鈕 ── */
for (const [id, i] of [['bEnv', 'sun'], ['bSnd', 'vol'], ['bMenu', 'menu'], ['bHome', 'map'], ['bPrev', 'prev'], ['bPlay', 'play'], ['bNext', 'next'], ['bShot', 'cam'], ['dx', 'x']]) $('#' + id).innerHTML = icon(i);

/* ── 場景 ── */
const veil = (t, s) => { $('#vT').textContent = t; $('#vS').textContent = s; $('#veil').classList.add('on'); }, unveil = () => { $('#veil').classList.remove('on'); B.classList.remove('loading'); };
const wait = ms => new Promise(r => setTimeout(r, ms));
function inset() { const h = B.classList.contains('home'); if (land()) return E.setInset(h ? { l: innerWidth * .5, r: 0, t: 0, b: 0 } : { l: 0, r: innerWidth * .46, t: 0, b: 0 }); if (mob()) return E.setInset({ l: 0, r: 0, t: 40, b: h ? innerHeight * .44 : $('#card').classList.contains('min') ? 150 : innerHeight * .48 }); E.setInset(h ? { l: 420, r: 0, t: 20, b: 0 } : { l: 0, r: innerWidth > 1180 ? 406 : 356, t: 0, b: 40 }); }
const mkStage = (id, title, opt) => { const s = new Stage(E, { id, title, ...opt }); s.sfx = n => A.sfx(n); return s; };
async function warm() { E.shadowNow = 3; try { await E.renderer.compileAsync(E.stage.group, E.cam, E.scene); } catch { } }
export async function home(push = true) {
  const my = ++token; pause(); auto = false; hideBubble(); closeHub(); busy = true; if (cur || !st) veil('四人西歐 26 天', '回到全景地圖'); await wait(cur ? 160 : 30);
  geo ||= await (await fetch('data/europe.json')).json(); if (my !== token) return; cur = null; stop = 0; B.classList.add('home'); E.setEnv({ hour: 10.5, weather: E.weather }); userEnv = false;
  st = mkStage('map', '四人西歐 26 天', MAP.opt); MAP.build(st, st.k, st.people, geo); st.finish(); st.onHub = openHub; E.setStage(st); E.setEnv({}); E.inset = mob() && !land() ? { l: 0, r: 0, t: 40, b: innerHeight * .44 } : land() ? { l: innerWidth * .5, r: 0, t: 0, b: 0 } : { l: 420, r: 0, t: 20, b: 0 }; E.applyInset(); overview(0); await warm(); labels(); A.ambience('nl', ['sea']); envUI(); busy = false; await wait(120); unveil(); flap(); if (push) history.replaceState(null, '', location.pathname + location.search); document.title = '四人西歐 26 天｜3D 立體導覽';
}
function overview(d = 2) { const c = MAP.cams[0]; E.look(c[0], c[1], d); }
export async function go(id, n = 0, play = playing) {
  const p = byId[id]; if (!p) return; closeHub(); hideBubble(); if ($('#book').open) $('#book').close(); if (cur === p) return toStop(n, play); const my = ++token; A.hush(); busy = true; veil(p.title, `${CC[p.cc][0]}・${dayText(p)}`);
  const [m] = await Promise.all([import(`./scenes/${p.file}.js`), wait(260)]); if (my !== token) return; const d = cache[id] = m[id];
  cur = p; stop = 0; B.classList.remove('home'); $('#labels').innerHTML = ''; userEnv = false; E.setEnv({ hour: p.hours_ ? p.hours_[0] : p.hour });
  try { st = mkStage(id, p.title, d.opt); st.squad = []; d.build(st, st.k, st.people); st.squad = SQUAD.map((q, i) => st.people.add({ x: 0, z: 0, speed: 1.2, pose: 'stand', ...q, name: '我們的' + q.role, lines: SAY[i] })); st.finish(); } catch (e) { console.error(e); }
  E.setStage(st); E.setEnv({}); card(); dash(); dots(); inset(); E.applyInset(); const c = d.cams[0]; E.look(c[0], c[1], 0); await warm(); if (my !== token) return; busy = false; envUI(); await wait(60); unveil(); A.ambience(p.cc, p.snd); document.title = p.title + '｜四人西歐 26 天'; toStop(n, play);
}
const SAY = [['這一站照表走，提早十分鐘到最安心。', '四個人的車票都在我這裡。'], ['站過去一點，光線正好！', '這個角度等一下黃昏再拍一次。'], ['逛完了嗎？我查到附近有好吃的。', '四個人點三份，剛剛好。'], ['這段歷史比課本精采多了。', '我把重點記在筆記本裡了。']];
const HELLO = { nl: ['Goedemorgen！早安，歡迎。', '過馬路記得看自行車道。', 'Dank je wel！謝謝你。'], be: ['Bonjour！Goeiedag！', '薯條要去排隊的那家才好吃。', '這裡說三種語言，別緊張。'], lu: ['Moien！你好。', '公車和電車都不用買票喔。'], fr: ['Bonjour！先打招呼，服務會好很多。', '左邊走到底就到了。', 'Bon voyage！旅途愉快。'], uk: ['Morning！天氣難得這麼好。', '手扶梯請靠右站。', 'Mind the gap，小心間隙。'] };
const dayText = p => p.day.map(d => TRIP[d - 1].date).join('、') + (p.day.length > 1 ? '' : `（${TRIP[p.day[0] - 1].w}）`);

/* ── 站點 ── */
function toStop(n, play = playing) {
  const c = cache[cur.id].cams; stop = Math.max(0, Math.min(c.length - 1, n)); hideBubble(); const [P, T, Q, y] = c[stop]; E.look(P, T, 2.8); if (cur.hours_ && !userEnv) { E.setEnv({ hour: cur.hours_[stop] }); envUI(); }
  if (st.squad) { const a = Math.atan2(P[0] - (Q ? Q[0] : 0), P[2] - (Q ? Q[1] : 0)); st.squad.forEach((s, i) => { s.hide = !Q; if (!Q) return; const x = Q[0] + (i % 2) * 1.1, z = Q[1] + Math.floor(i / 2) * .9; s.x = x + Math.sin(a) * 4.2; s.z = z + Math.cos(a) * 4.2; s.y = Q[2] ?? y ?? 0; s.to = [x, z]; s.toRy = Math.atan2(T[0] - x, T[2] - z) + (i - 1.5) * .16; if (Q[2]) { s.x = x; s.z = z; s.ry = s.toRy; s.to = null; } }); }
  $$('#dots li').forEach((l, i) => l.classList.toggle('on', i === stop)); visited.add(cur.id); store.set('seen', [...visited]); history.replaceState(null, '', `#${cur.id}${stop ? '/' + stop : ''}`); if (tab === '解說') body(); if (play) narrate(); else { A.hush(); playing = false; playUI(); $('#cap').textContent = ''; }
}
const text = () => stop ? cur.stops[stop - 1].t : cur.intro;
function narrate() { playing = true; playUI(); if (tab !== '解說') setTab('解說'); const my = token, k = stop, id = cur; A.speak(text(), { onLine(i, s) { if (cur !== id || stop !== k) return; $('#cap').textContent = s; spans.forEach((e, j) => e.classList.toggle('on', j === i)); const e = spans[i], b = $('#body'); if (e) { const y = e.offsetTop - b.offsetTop; if (y < b.scrollTop || y > b.scrollTop + b.clientHeight - 70) b.scrollTo({ top: y - 40, behavior: 'smooth' }); } }, onEnd() { if (my !== token) return; $$('#dots li')[k]?.classList.add('ok'); $('#cap').textContent = ''; setTimeout(() => { if (my === token && playing && cur === id && stop === k) next(true); }, 700); } }); }
export function next(byTour) { if (busy) return; if (!cur) return go(PLACES[0].id, 0, playing); if (stop < cache[cur.id].cams.length - 1) return toStop(stop + 1); const i = PLACES.indexOf(cur); if (i < PLACES.length - 1) go(PLACES[i + 1].id, 0, playing); else if (byTour) { pause(); home(); } }
function prev() { if (busy || !cur) return; if (stop > 0) return toStop(stop - 1); const i = PLACES.indexOf(cur); if (i) go(PLACES[i - 1].id, 0, playing); }
function pause() { playing = false; A.hush(); playUI(); $('#cap').textContent = ''; }
const playUI = () => { const b = $('#bPlay'); b.innerHTML = icon(playing ? 'pause' : 'play'); b.setAttribute('aria-label', playing ? '暫停導覽' : '播放導覽'); };

/* ── 景點卡 ── */
const TABS = ['解說', '人文', '交通', '票價', '四人提示'];
function card() { const p = cur; B.style.setProperty('--cc', CC[p.cc][1]); $('#cDay').textContent = '第 ' + p.day.join('、') + ' 天，' + dayText(p); $('#cCC').textContent = CC[p.cc][0]; $('#cT').textContent = p.title; $('#cEn').textContent = p.en; tab = '解說'; tabsUI(); body(); }
function tabsUI() { const L = mob() ? [...TABS, '儀表'] : TABS; if (!L.includes(tab)) tab = '解說'; $('#tabs').innerHTML = L.map(t => `<button role="tab" aria-selected="${t === tab}">${t}</button>`).join(''); $$('#tabs button').forEach(b => b.onclick = () => setTab(b.textContent)); }
function setTab(t) { tab = t; $$('#tabs button').forEach(b => b.setAttribute('aria-selected', b.textContent === t)); body(); }
function body() {
  const p = cur, b = $('#body'), D = $('#dash'); if (b.contains(D)) B.insertBefore(D, $('#card')); b.scrollTop = 0; spans = [];
  if (tab === '解說') { b.innerHTML = `<h3>${stop ? cur.stops[stop - 1].n : '這一站'}</h3><p>${A.split(text()).map(s => `<span class="sp">${s}</span>`).join('')}</p><ul class="sl">${[{ n: '全景' }, ...p.stops].map((s, i) => `<li><button class="${i === stop ? 'on' : ''}"><b>${i || '全'}</b>${s.n}</button></li>`).join('')}</ul>`; spans = $$('.sp', b); $$('.sl button', b).forEach((x, i) => x.onclick = () => toStop(i, true)); }
  else if (tab === '人文') b.innerHTML = `<h3>歷史人文</h3><p>${p.hist}</p><table>${p.facts.map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td></tr>`).join('')}</table>`;
  else if (tab === '交通') b.innerHTML = `<h3>怎麼去</h3><ul class="go">${p.go.map(g => `<li>${g}</li>`).join('')}</ul><p style="margin-top:14px"><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=transit" target="_blank" rel="noopener">用 Google 地圖查大眾運輸路線</a></p>`;
  else if (tab === '票價') b.innerHTML = `<h3>票價與時間</h3><table>${p.fee.map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td></tr>`).join('')}</table><p style="margin-top:12px">${p.hours}</p><p class="src">2026 年 12 月 26 日整理，標「約」為估計值。出發前請到官網再確認。</p>`;
  else if (tab === '四人提示') b.innerHTML = `<h3>四個人怎麼玩</h3><p class="note">${p.tip}</p><h3>吃什麼</h3><p>${p.eat}</p><h3>這天的安排</h3><p>${p.day.map(d => TRIP[d - 1]).map(t => `${t.date} ${t.t}。${t.why || ''}`).join('<br>')}</p>`;
  else { b.innerHTML = ''; b.append(D); }
}
function dots() { $('#dots').innerHTML = ['全景', ...cur.stops.map(s => s.n)].map(n => `<li><button aria-label="${n}" title="${n}"><i></i></button></li>`).join(''); $$('#dots button').forEach((b, i) => b.onclick = () => toStop(i)); }

/* ── 儀表板 ── */
let G = []; const arc = (f, r = 30) => { const a = Math.PI * (1 - f); return `M7 40A${r} ${r} 0 0 1 ${37 + Math.cos(a) * r} ${40 - Math.sin(a) * r}`; };
function dash() { $('#gauges').innerHTML = st.meters.map(m => `<div class="g"><svg viewBox="0 0 74 46" aria-hidden="true"><path d="${arc(1)}" stroke="#ffffff30" stroke-width="7" fill="none"/><path class="v" stroke="#ffc917" stroke-width="7" fill="none"/><line x1="37" y1="40" x2="37" y2="17" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><circle cx="37" cy="40" r="3.6" fill="#fff"/></svg><span>${m.label}<output></output></span></div>`).join(''); G = $$('.g').map((e, i) => ({ m: st.meters[i], v: $('.v', e), l: $('line', e), o: $('output', e) })); $('#acts').innerHTML = ''; st.acts.forEach(a => { const b = document.createElement('button'); b.textContent = a.label; b.onclick = () => { A.wake(); a.fn(); envUI(); }; $('#acts').append(b); }); }
function gauges() { for (const g of G) { const v = +g.m.get() || 0, f = Math.max(0, Math.min(1, (v - g.m.min) / (g.m.max - g.m.min))); g.v.setAttribute('d', arc(Math.max(.004, f))); g.l.setAttribute('transform', `rotate(${f * 180 - 90} 37 40)`); g.o.textContent = (g.m.fmt ? g.m.fmt(v) : v.toFixed(g.m.dp ?? 0)) + (g.m.unit ? ' ' + g.m.unit : ''); } }

/* ── 全景：標籤、看板、城市選單 ── */
let L = [];
function labels() { $('#labels').innerHTML = ''; L = MAP.HUBS.map((h, i) => { const e = document.createElement('div'); e.className = 'lb'; e.style.background = e.style.borderColor = CC[h.cc][1] === '#d9a400' ? '#7a5b00' : h.cc === 'lu' ? '#176c92' : h.cc === 'nl' ? '#b8480c' : CC[h.cc][1]; e.innerHTML = `${h.n}<small>${h.d}</small>`; $('#labels').append(e); const [x, z] = MAP.XY(h.lon, h.lat); return { e, i, x, z, y: i === 8 ? 12.4 : 8 }; }); }
const V = { x: 0, y: 0 }; let v3; const proj = (x, y, z) => { v3 ||= E.cam.position.clone(); v3.set(x, y, z).project(E.cam); V.x = (v3.x + 1) / 2 * innerWidth; V.y = (1 - v3.y) / 2 * innerHeight; V.z = v3.z; return V; };
function place() { const T = [], R = L.map(l => { const p = proj(l.x, l.y, l.z), w = l.e.offsetWidth, h = l.e.offsetHeight; return { l, x: p.x > -40 && p.x < innerWidth + 40 ? Math.max(4, Math.min(innerWidth - w - 4, p.x - w / 2)) : p.x - w / 2, y: p.y - h, w, h }; }).sort((a, b) => b.y - a.y); for (const r of R) { for (let n = 0; n < 6; n++) { const o = T.find(t => r.x < t.x + t.w + 3 && r.x + r.w + 3 > t.x && r.y < t.y + t.h + 3 && r.y + r.h + 3 > t.y); if (!o) break; r.y = o.y - r.h - 4; } T.push(r); r.l.box = r; r.l.e.style.transform = `translate(${r.x}px,${r.y}px)`; } }
function openHub(i) { const h = MAP.HUBS[i]; if (h.go.length === 1) return go(h.go[0]); const e = $('#hub'); e.innerHTML = `<h3>${h.n}</h3>` + h.go.map(id => `<button data-id="${id}">${byId[id].title}${byId[id].isNew ? '<span class="new">新加入</span>' : ''}</button>`).join(''); e.hidden = false; const b = L[i].box, w = 268, H = e.offsetHeight; e.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.x + b.w / 2 - w / 2)) + 'px'; e.style.top = Math.max(64, Math.min(innerHeight - H - 10, b.y + b.h + 8)) + 'px'; $$('button', e).forEach(x => x.onclick = () => { A.wake(); go(x.dataset.id, 0, true); }); $('button', e).focus({ preventScroll: true }); A.sfx('click'); }
function closeHub() { $('#hub').hidden = true; }
let flapT = []; const POOL = '阿姆斯特丹鹿海牙布魯日根塞爾盧森堡拉科馬巴黎倫敦劍橋';
function flap() { flapT.forEach(clearTimeout); flapT = []; const el = $('#board'); el.innerHTML = MAP.HUBS.map((h, i) => `<button class="fr" data-i="${i}" aria-label="${h.d} ${h.n}"><i class="cdot" style="background:${CC[h.cc][1]}"></i><span class="fd">${[...h.d.padEnd(9)].map(c => `<span class="fc">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</span><span class="fn">${[...h.n.padEnd(6, '　')].map(c => `<span class="fc">${c}</span>`).join('')}</span><span class="fk">${h.go.length} 景</span></button>`).join(''); $$('.fr', el).forEach(b => b.onclick = () => { A.wake(); openHub(+b.dataset.i); }); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; $$('.fc', el).forEach((c, i) => { const f = c.textContent, num = /[\d/–\s\u00a0]/.test(f); if (f === '　' || f === '\u00a0') return; for (let k = 0; k < 5; k++) flapT.push(setTimeout(() => c.textContent = k === 4 ? f : num ? '0123456789'[Math.random() * 10 | 0] : POOL[Math.random() * POOL.length | 0], 60 + k * 75 + (i % 15) * 26 + (i / 15 | 0) * 45)); }); }

/* ── 人物對話 ── */
let talk = null; const hideBubble = () => { talk = null; $('#bubble').style.visibility = 'hidden'; };
function person(p) { const G = p.lines || HELLO[cur?.cc || 'nl']; p.li = (p.li ?? (p.lines ? -1 : Math.floor(Math.random() * 3))) + 1; const t = G[p.li % G.length]; $('#bubble').innerHTML = `<b>${p.name || '當地路人'}</b>${t}`; talk = { p, until: st.time + 4.5 + t.length * .06 }; if (p.sfx) A.sfx(p.sfx); else A.sfx('click'); }

/* ── 時間天氣 ── */
const hm = h => { h = h % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60 + .01)).padStart(2, '0')}`; };
function envUI() { $('#rHour').value = E.hour; $('#oHour').textContent = hm(E.hour); $$('#gWx button').forEach(b => b.classList.toggle('on', b.dataset.w === E.weather)); $('#bEnv').innerHTML = icon(E.weather === 'rain' ? 'rain' : E.night > .5 ? 'moon' : 'sun'); }
const sndUI = () => $('#bSnd').innerHTML = icon(A.snd.on ? 'vol' : 'mute');
export const saveSnd = () => store.set('snd', { voice: A.snd.voice, rate: A.snd.rate, music: A.snd.music });

/* ── 啟動 ── */
function wire() {
  const c = (id, f) => $('#' + id).onclick = e => { A.wake(); f(e); }; c('brand', () => cur ? home() : overview()); c('bHome', () => home()); c('bAll', () => { pause(); toStop(0, false); }); c('bPrev', prev); c('bNext', () => next()); c('bPlay', () => playing ? pause() : narrate()); c('bTour', () => { playing = true; go(PLACES[0].id, 0, true); }); c('bTrip', () => panel('trip'));
  c('bWalk', () => { if (E.walk) { E.walkOff(); return; } E.walkOn(E.cam.position.x, E.cam.position.z); $('#bWalk').setAttribute('aria-pressed', 'true'); $('#cap').textContent = '拖曳轉頭，點地面往前走'; setTimeout(() => { if (!playing) $('#cap').textContent = ''; }, 3200); }); E.onWalk = w => $('#bWalk').setAttribute('aria-pressed', w);
  c('bShot', async () => { A.sfx('shutter'); const b = await E.still(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `西歐26天_${cur?.title || '全景'}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  c('bEnv', () => { const e = $('#env'); e.hidden = !e.hidden; $('#bEnv').setAttribute('aria-expanded', !e.hidden); envUI(); }); c('bSnd', () => { A.mute(A.snd.on); sndUI(); if (A.snd.on && playing) narrate(); }); c('bMenu', () => panel('trip')); $$('#nav button').forEach(b => b.onclick = () => panel(b.dataset.p)); $('#dx').onclick = () => $('#book').close(); $('#book').onclick = e => { if (e.target === $('#book')) $('#book').close(); };
  $('#rHour').oninput = e => { userEnv = true; const h = +e.target.value; $('#oHour').textContent = hm(h); clearTimeout(wire.t); wire.t = setTimeout(() => { E.setEnv({ hour: h }); envUI(); }, 60); }; $$('#gHour button').forEach(b => b.onclick = () => { userEnv = true; E.setEnv({ hour: +b.dataset.h }); envUI(); }); $$('#gWx button').forEach(b => b.onclick = () => { E.setEnv({ weather: b.dataset.w }); envUI(); });
  $('#grip').onclick = () => { $('#card').classList.toggle('min'); inset(); }; let gy = 0; $('#card header').addEventListener('pointerdown', e => gy = e.clientY); $('#card header').addEventListener('pointerup', e => { if (mob() && Math.abs(e.clientY - gy) > 24) { $('#card').classList.toggle('min', e.clientY > gy); inset(); } }); $('#dashH').onclick = () => $('#dash').classList.toggle('min');
  addEventListener('resize', () => { if (!st) return; inset(); if (cur) { tabsUI(); if (!mob() && $('#body').contains($('#dash'))) setTab('解說'); } });
  addEventListener('keydown', e => { if ($('#book').open || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape') { closeHub(); $('#env').hidden = true; } if (!cur) return; if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); playing ? pause() : narrate(); } else if (e.key === 'h' || e.key === 'H') home(); });
  document.addEventListener('pointerdown', () => A.wake(), { once: true }); document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
  E.onUser = () => { closeHub(); $('#env').hidden = true; }; E.onPerson = person; E.sfx = A.sfx; E.onHit = h => { envUI(); if (cur && !playing) { $('#cap').textContent = h.label; clearTimeout(wire.h); wire.h = setTimeout(() => { if (!playing) $('#cap').textContent = ''; }, 1600); } };
  E.onTap = e => { closeHub(); $('#env').hidden = true; if (cur) return false; const l = L.find(l => l.box && e.clientX > l.box.x && e.clientX < l.box.x + l.box.w && e.clientY > l.box.y && e.clientY < l.box.y + l.box.h); if (l) { openHub(l.i); return true; } return false; };
  E.onHover = (b, e) => { const t = $('#tip'), n = b?.hit?.label || b?.person?.name || (b?.person ? '點一下打招呼' : b?.prop ? '拖曳或點一下' : ''); t.style.visibility = n ? 'visible' : 'hidden'; if (n) { t.textContent = n; t.style.transform = `translate(${Math.min(innerWidth - 160, e.clientX + 14)}px,${e.clientY + 16}px)`; } };
  let gt = 0; E.onFrame = dt => { if (!cur) place(); else if ((gt += dt) > .16) { gt = 0; gauges(); } if (talk) { const p = talk.p, q = proj(p.x, p.y + 2.05, p.z), b = $('#bubble'); if (st.time > talk.until || q.z > 1) hideBubble(); else { b.style.visibility = 'visible'; b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, q.x - b.offsetWidth / 2))}px,${Math.max(66, q.y - b.offsetHeight)}px)`; } } };
}
async function boot() {
  const u = new URLSearchParams(location.search), low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4; const q = +(u.get('q') ?? store.get('q', low ? 0 : 1));
  try { await Promise.race([Promise.all([document.fonts.load('700 20px "Noto Sans TC"', '四人西歐'), document.fonts.load('800 20px "Noto Sans TC"', '西')]), wait(4000)]); E = new Engine($('#gl'), q); } catch (e) { console.error(e); $('#vT').textContent = '無法啟動 3D'; $('#vS').textContent = '請更新瀏覽器，或在設定中開啟硬體加速（WebGL 2）'; return; }
  if (u.has('mute')) A.snd.voice = false; wire(); sndUI(); E.start(); const [, id, n] = location.hash.match(/^#(\w+)(?:\/(\d+))?/) || []; if (byId[id]) await go(id, +n || 0, false); else await home(false);
  addEventListener('hashchange', () => { const m = location.hash.match(/^#(\w+)(?:\/(\d+))?/); if (m && byId[m[1]]) go(m[1], +m[2] || 0, false); });
  if ('serviceWorker' in navigator && !u.has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
window.__eu = { get E() { return E; }, get st() { return st; }, get cur() { return cur; }, get stop() { return stop; }, get playing() { return playing; }, get busy() { return busy; }, go, home, next, A, PLACES, openHub };
boot();
