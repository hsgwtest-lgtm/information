/* 画面のつなぎ役：道場（ホーム）、ページの行き来、毎コマの更新 */
(function (G) {
'use strict';
const { $, el, esc, rich, icon, Player, Tags, toast } = G.UI, S = G.STORE, SND = G.SND, TM = G.TERMS, ST = G.ST, { done, fuda, kan } = G.LES, D2 = document.documentElement;
const app = G.APP = { w: null, pl: null, b: null, tapper: null, les: null }; let stack = [], cur = null, shH = 0.5, W = 0, H = 0, wide = false, lastT = 0, touchAt = 0, idle = 0, tw = [], odd = 0, fresh = false, tip = false;
/* 3Dが使えない端末でも、読む・解く・表を作るはできるようにする */
const flat = () => { const n = () => {}, s = { g: null, spot: {}, at: {}, loop: [{}], apply: n, frame: n, mark: n, sync: () => false, set: () => false }; return new Proxy({ st: new Proxy({}, { get: () => s }), vw: 1, vh: 1, cur: {}, view: 'home', flat: 1 }, { get: (t, k) => (k in t ? t[k] : n), set: (t, k, v) => { t[k] = v; return true; } }); };
function build() {
  const w = new G.World($('#gl')), A = w.atlas, g = ST.gate(A), de = ST.desk(A); w.add(g, 0, -7.4); w.add(ST.circuit(A), -1.4, -5.75); w.add(ST.energy(A), 1.4, -5.75); w.add(ST.cell(A), 0, -2.95); w.add(ST.curtain(A), -1.4, -0.05); w.add(ST.gap(A), 1.4, -0.05); w.add(ST.contact(A), -1.4, 2.6); w.add(ST.ai(A), 1.4, 2.6); w.add(de, 0, 5.0); w.add(de.shelf, 1.9, 4.4); A.redraw(); return w;
}
/* 道場のふだんの姿に戻す */
function tidy() { const s = app.w.st; s.cell.apply({ sc: 'I', fence: 1, door: 'sw' }); s.cell.frame(s.cell.loop[0]); s.cell.mark(null); s.curtain.apply({ S: 0.4 }); s.gap.apply({ part: 'hand', gap: 0.1 }); s.contact.apply({ part: 'hand' }); s.ai.apply({}); s.ai.mark(null); s.energy.apply({}); s.energy.sync(new G.SIM.Energy(), 1); s.circuit.apply({ arch: 'one' }); s.circuit.sync(new G.SIM.Circuit('one'), 1); s.gate.set(TM.map(t => done(t.n))); app.w.need = true; }

/* ---------------- ページ ---------------- */
const PAGE = {
  home: () => ({ home: 1 }), learn, st: station, term: p => { const l = new G.Lesson(app, p.n, p.i); app.les = l; return { el: l.root, sc: l.sc, les: l, stage: 1 }; }, fin, ra: () => G.RA.home(app), rae: p => G.RA.edit(app, p), raw: p => G.RA.row(app, p), ref: () => G.REF.home(app), tool: p => G.REF.tool(app, p),
};
app.go = (name, p, rep) => { SND.wake(); const e = { name, p: p || {} }; if (rep && stack.length > 1) { stack[stack.length - 1] = e; } else { if (stack.length) stack[stack.length - 1].y = cur && cur.sc ? cur.sc.scrollTop : 0; stack.push(e); try { history.pushState({ d: stack.length }, ''); } catch (x) {} } show(e); };
app.back = () => { if (stack.length > 1) { try { history.back(); } catch (x) { pop(stack.length - 1); } } };
function pop(d) { if (d < 1) d = 1; while (stack.length > d) stack.pop(); show(stack[stack.length - 1], 1); }
addEventListener('popstate', e => { const m = $('#modal'); if (!m.hidden) { m.hidden = true; m.textContent = ''; } pop((e.state && e.state.d) || 1); });
app.home = () => { const n = stack.length - 1; if (n > 0) { try { history.go(-n); } catch (x) { pop(1); } } };
function show(e, isBack) {
  if (fresh && e.name === 'home') return location.reload();                                      // 新しい版は、道場に戻ったときに切り替える
  if (tip) { tip = false; $('#toast').className = ''; }
  if (cur) { if (cur.les) cur.les.close(); if (cur.close) cur.close(); } app.les = null; app.b = null; app.tapper = null; app.pl.stop(true); app.stage(null); Tags.set(null, []); app.w.focus(null); const v = $('#view'); v.textContent = '';
  const p = cur = PAGE[e.name](e.p, isBack); p.name = e.name; document.body.dataset.page = e.name; $('#sheet').hidden = !!p.home; $('#dock').classList.toggle('off', !p.home); $('#pins').classList.toggle('off', !p.home); $('#back').hidden = !!p.home; $('#brand').hidden = !p.home; $('#homeb').hidden = !!p.home || stack.length < 3; document.body.classList.toggle('full', !!p.full);
  if (p.home) { tidy(); dock(); layout(); app.w.go('home'); } else { v.append(p.el); layout(); if (p.les) p.les.show(p.les.i); else app.w.go(p.cam || 'home'); if (isBack && e.y && p.sc) p.sc.scrollTop = e.y; p.enter && p.enter(); } touchAt = performance.now();
}
app.stage = n => { const s = $('#stage'); s.textContent = ''; s.hidden = !n; document.body.classList.toggle('staged', !!n); if (n) { const b = el('<div class="brd"></div>'); b.append(n); s.append(b); } };
/* ---------------- 大きさ ---------------- */
function inset() { const q = getComputedStyle($('#sa')); return { t: parseFloat(q.height) || 0, b: parseFloat(q.paddingBottom) || 0 }; }      // 画面の切り欠きの分
function layout() {
  W = innerWidth; H = innerHeight; wide = W > 760 && W / H > 0.95; document.body.classList.toggle('wide', wide); const sa = inset(), T = sa.t + 54, p = cur || { home: 1 }, pl = !$('#play').hidden; let h = 0, r = 0;
  if (!p.home) { if (wide) r = p.full ? Math.min(760, Math.round(W * 0.6)) : Math.min(460, Math.round(W * 0.44)); else h = p.full ? H - T : Math.round(Math.max(H * 0.3, Math.min(H - T - 120, H * shH))); } D2.style.setProperty('--sh', h + 'px'); D2.style.setProperty('--sw', r + 'px');
  const q = p.home ? { t: T + (wide ? 14 : 30), r: 0, b: (wide ? 84 : 84) + sa.b, l: 0 } : { t: T + (p.full ? 0 : 34), r, b: h + (p.full ? 0 : pl ? 60 : 16), l: 0 }; app.w.W = W; app.w.H = H; if (!app.w.flat) { const k = W + 'x' + H; if (app.sz !== k) { app.sz = k; app.w.resize(W, H, q); } app.w.refit(q, true); app.w.cut(r, h, true); } app.w.need = true; pk = '';
}
app.layout = layout;
function grab() { const g = $('#grab'); let y0 = 0, h0 = 0, on = 0, mv = 0; g.onpointerdown = e => { on = 1; mv = 0; y0 = e.clientY; h0 = shH * H; g.setPointerCapture(e.pointerId); $('#sheet').classList.add('drag'); }; g.onpointermove = e => { if (!on || cur.full) return; mv = Math.max(mv, Math.abs(e.clientY - y0)); shH = Math.min(0.84, Math.max(0.3, (h0 + y0 - e.clientY) / H)); layout(); }; g.onpointerup = g.onpointercancel = () => { if (on && mv < 6 && !cur.full) { shH = shH > 0.62 ? 0.5 : 0.76; layout(); } on = 0; $('#sheet').classList.remove('drag'); }; }

/* ---------------- 道場 ---------------- */
const PINS = [['circuit'], ['energy'], ['cell'], ['curtain'], ['gap'], ['contact'], ['ai'], ['desk', 'アセス表'], ['shelf', '資料棚']]; let pins = [], pk = '';
function makePins() { const b = $('#pins'); PINS.forEach(([id, n]) => { const s = app.w.st[id], e = el(`<button type="button" class="pin ${n ? 'lead' : ''}">${esc(n || s.name)}</button>`); e.onclick = () => enter(id); b.append(e); pins.push([e, s]); }); }
function putPins() { const c = app.w.cur, k = [c.az, c.el, c.d, c.t && c.t.x, c.t && c.t.z, app.w.vw, app.w.vh].map(v => (v || 0).toFixed(2)).join(); if (k === pk) return; pk = k; for (const [e, s] of pins) { const p = app.w.toScreen(s, s.pin), w = e.offsetWidth / 2; e.style.transform = `translate(${Math.min(W - w - 4, Math.max(w + 4, p[0])).toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; } }
function enter(id) { SND.wake(); SND.tap(); if (!S.d.hint) { S.d.hint = 1; S.save(); } if (id === 'gate') app.go('learn'); else if (id === 'desk') app.go('ra'); else if (id === 'shelf') app.go('ref'); else app.go('st', { id }); }
const nextT = () => { const l = S.d.last && TM[S.d.last - 1]; if (l && !done(l.n)) return l; return TM.find(t => !done(t.n)) || null; };
function dock() { const t = nextT(), n = TM.filter(q => done(q.n)).length, d = $('#dock'); d.innerHTML = `<button type="button" class="lead">${t ? fuda(t.n, 'sm') : fuda(15, 'sm')}<span><small>${!t ? '15枚すべて返りました' : n || (S.d.terms[t.n] && S.d.terms[t.n].at) ? '続きを学ぶ' : '学び始める'}</small><b>${t ? esc(t.t) : '復習する'}</b></span></button><button type="button" class="sub">${icon('tag')}<span>札</span></button><button type="button" class="sub">${icon('sheet')}<span>アセス表</span></button>`; const [a, c, b] = d.children; c.setAttribute('aria-label', '札の一覧'); c.onclick = () => enter('gate'); a.onclick = () => { SND.tap(); t ? app.go('term', { n: t.n }) : app.go('learn'); }; b.onclick = () => enter('desk'); }
function station(p) {
  const d = G.LABS[p.id], r = el(`<div class="scroll pad"><h2>${esc(d.name)}</h2><p class="lead">${esc(d.desc)}</p></div>`), x = el('<div class="rae"></div>'); x.append(r); const q = { el: x, sc: r, stage: 1, cam: d.cam(d.def || {}), enter() { q.b = app.b = new G.Bench(app, p.id, { foot: b => { const f = el('<div class="lf"></div>'); f.append(b); x.append(f); }, reveal: e => e.scrollIntoView({ block: 'nearest', behavior: G.calm() ? 'auto' : 'smooth' }) }); r.append(q.b.root); const L = el('<div class="rel"><p class="cn">この体感機を使う稽古</p></div>'); d.terms.forEach(n => { const b = el(`<button type="button">${fuda(n, 'sm')}<span>${esc(TM[n - 1].t)}</span></button>`); b.onclick = () => app.go('term', { n }); L.append(b); }); r.append(L); dots(q.b); }, close() { q.b && q.b.close(); } }; return q;
}
/* さわれる部品に、青い印を出す */
function dots(b) { if (!b || !b.m) return; const a = b.st.at || {}; Tags.set(b.st, Object.keys(a).filter(k => b.d.act.some(q => q[0] === k) && !(b.o.noact && b.o.noact.includes(k)) && !(b.d.hide && b.d.hide(k, b.p))).map(k => ({ at: a[k], h: '', c: 'dot' }))); } app.dots = dots;
function learn() {
  const n = TM.filter(t => done(t.n)).length, b = el(`<div class="scroll pad learn"><h2>学ぶ</h2><p class="lead">${n ? `返した札は、${n}枚。` : '終えると、赤い字の札が、黒い字に返ります。'}15枚で、卒業です。</p></div>`), gs = []; TM.forEach(t => { if (!gs.includes(t.g)) gs.push(t.g); }); const nx = nextT();
  gs.forEach(g => { b.append(el(`<h3>${esc(g)}</h3>`)); const r = el('<div class="fds"></div>'); TM.filter(t => t.g === g).forEach(t => { const st = S.d.terms[t.n], pr = st && !done(t.n) && st.at ? Math.round(st.at / (t.steps.length - 1) * 100) : 0, e = el(`<button type="button" class="fd ${done(t.n) ? 'on' : ''} ${nx && nx.n === t.n ? 'nx' : ''}" aria-label="${t.n} ${esc(t.t)}${done(t.n) ? '（修了）' : ''}"><i>${kan(t.n)}</i><b>${esc(t.t)}</b>${done(t.n) ? '<u>済</u>' : pr ? `<s style="--p:${pr}%"></s>` : ''}</button>`); e.onclick = () => { SND.tap(); app.go('term', { n: t.n }); }; r.append(e); }); b.append(r); }); const sh = el(`<button type="button" class="btn sec wide nxt">${icon('ppl')}みんなで使う</button>`); sh.onclick = () => { SND.tap(); app.go('tool', { k: 'share' }); }; b.append(sh);
  return { el: b, sc: b, full: 1, cam: 'gate' };
}
/* 札が返る */
function fin(p) {
  const t = TM[p.n - 1], all = TM.every(q => done(q.n)), nx = nextT(), b = el(`<div class="scroll pad fin"><div class="fint">${fuda(t.n)}<div><h2>${all && p.first ? '十五枚、すべて返りました' : p.first ? '札が、返りました' : 'もう一度、終えました'}</h2><p>${esc(t.t)}</p></div></div>${all && p.first ? '<p class="lead">道場の稽古は、これで終わりです。次は、自分の職場で使ってください。</p>' : ''}</div>`), c = [];
  if (all) c.push(['btn', 'アセス表を作る', () => app.go('ra', {}, 1)]); else if (nx) c.push(['btn', `次へ：${nx.t}`, () => app.go('term', { n: nx.n }, 1)]); c.push(['btn sec', '札の一覧', () => app.go('learn', {}, 1)], ['btn sec', '道場へ戻る', () => app.home()]); c.forEach(([k, n, f]) => { const q = el(`<button type="button" class="${k} wide">${esc(n)}</button>`); q.onclick = () => { SND.tap(); f(); }; b.append(q); });
  return { el: b, sc: b, stage: 1, cam: 'gate', enter() { const g = app.w.st.gate; g.set(TM.map(q => done(q.n) && !(p.first && q.n === p.n))); if (p.first && !p.seen && g.tags) { p.seen = 1; const m = g.tags[p.n - 1]; setTimeout(() => { SND.wood(2); tw.push({ u: 0, f: u => { m.rotation.y = Math.PI * (1 - u) * (1 + 0.16 * Math.sin(u * Math.PI)); m.position.z = 0.03 + 0.16 * Math.sin(u * Math.PI); } }); }, 750); } } };
}
app.finish = (t, first) => { SND.good(); app.go('fin', { n: t.n, first }, 1); };

/* ---------------- 3Dへのタッチ ---------------- */
function touch() {
  const c = $('#gl'), P = new Map(); let mv = 0, d0 = 0, m0 = null, t0 = 0; const xy = e => [e.clientX, e.clientY];
  c.onpointerdown = e => { SND.wake(); try { c.setPointerCapture(e.pointerId); } catch (x) {} P.set(e.pointerId, xy(e)); mv = P.size > 1 ? 99 : 0; t0 = performance.now(); touchAt = t0; if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); m0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } };
  c.onpointermove = e => { const o = P.get(e.pointerId); if (!o) return; const n = xy(e), dx = n[0] - o[0], dy = n[1] - o[1]; P.set(e.pointerId, n); touchAt = performance.now(); mv += Math.abs(dx) + Math.abs(dy); if (P.size === 1) { if (mv > 7) e.shiftKey ? app.w.pan(dx, dy) : app.w.orbit(dx, dy); } else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (d0 > 0 && d > 0) app.w.zoom(d0 / d); app.w.pan(m[0] - m0[0], m[1] - m0[1]); d0 = d; m0 = m; } };
  const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (e.type === 'pointerup' && mv <= 7 && performance.now() - t0 < 600) tap(e.clientX, e.clientY); if (P.size === 1) mv = 99; }; c.onpointerup = up; c.onpointercancel = up; c.onwheel = e => { e.preventDefault(); app.w.zoom(e.deltaY > 0 ? 1.08 : 0.926); touchAt = performance.now(); };
  c.onkeydown = e => { const k = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, 18], ArrowDown: [0, -18] }[e.key]; if (k) { app.w.orbit(...k); e.preventDefault(); } else if (e.key === '+' || e.key === '-') app.w.zoom(e.key === '+' ? 0.92 : 1.08); };
}
const bench = () => app.b || (app.les && app.les.b); function tap(x, y) { if (app.w.flat) return; if (app.tapper && app.tapper(x, y)) return; const h = app.w.pick(x, y); if (!h) return; if (cur.home) return enter(h.station); if (h.act) { const b = bench(); b && b.touch(h.act); } }

/* ---------------- 毎コマ ---------------- */
function frame(t) {
  const dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000)); lastT = t; app.pl.tick(dt); const b = bench(); if (b) b.tick(dt); tw = tw.filter(q => { q.u = Math.min(1, q.u + dt / 0.55); q.f(G.SIM.ease(q.u)); app.w.need = true; return q.u < 1; });
  if (app.w.flat) return; const w = app.w; if (cur && cur.home && !G.calm() && t - touchAt < 60000) { idle += dt; odd ^= 1; if (odd) { const c = w.st.cell; c.frame(c.loop[Math.floor(idle * 60) % c.loop.length]); w.need = true; } }
  w.step(dt); if (!w.need) return; if (cur && cur.home) putPins(); if (cur && (cur.full && !wide || document.body.classList.contains('staged'))) { w.need = false; return; } Tags.put(w); w.render();
}
app.frame = frame;
function loop(t) { requestAnimationFrame(loop); if (!document.hidden) frame(t); }
function theme() { const t = S.d.set.light || (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'); D2.dataset.light = t; app.w.setTheme(t); $('#sun').innerHTML = icon(t === 'night' ? 'moon' : 'sun'); $('#sun').setAttribute('aria-label', t === 'night' ? '明るくする' : '暗くする'); document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = t === 'night' ? '#24221b' : '#ffc91f'; m.removeAttribute('media'); }); }
async function start() {
  const bar = p => { const b = $('#bootbar'); if (b) b.style.width = p + '%'; }; bar(30); try { await Promise.race([Promise.all(['800 20px "LINE Seed JP"', '20px "Yuji Boku"'].map(f => document.fonts.load(f, '安全道場一'))), new Promise(r => setTimeout(r, 5000))]); } catch (e) {} bar(60);
  try { app.w = build(); } catch (e) { console.warn('3Dなし', e); app.w = flat(); document.body.classList.add('no3d'); } bar(90); app.pl = new Player(app.w); SND.set(S.d.set.snd !== 0); theme(); if (!app.w.flat) makePins(); touch(); grab(); $('#ver').textContent = G.APP_VERSION ? 'ver ' + G.APP_VERSION : '';
  const sb = $('#snd'), sd = () => { sb.innerHTML = icon(SND.on ? 'snd' : 'mute'); sb.setAttribute('aria-label', SND.on ? '音を消す' : '音を出す'); }; sd(); sb.onclick = () => { SND.set(!SND.on); S.d.set.snd = SND.on ? 1 : 0; S.save(); sd(); SND.tap(); }; $('#sun').onclick = () => { S.d.set.light = D2.dataset.light === 'night' ? 'day' : 'night'; S.save(); theme(); SND.relay(); }; matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!S.d.set.light) theme(); }); $('#back').onclick = () => { SND.tap(); app.back(); }; $('#homeb').onclick = () => { SND.tap(); app.home(); };
  let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName) && innerWidth === W) return; layout(); }); }); document.addEventListener('visibilitychange', () => { lastT = performance.now(); SND.sleep(document.hidden); }); try { history.replaceState({ d: 1 }, ''); } catch (e) {} stack = [{ name: 'home', p: {} }]; show(stack[0]); bar(100);
  const bo = $('#boot'); bo.style.opacity = 0; setTimeout(() => { bo.remove(); if (!S.d.hint && !app.w.flat) { toast('気になる体感機に、さわってください'); tip = true; } }, 450); requestAnimationFrame(loop); if ('serviceWorker' in navigator && G.APP_VERSION && location.protocol !== 'file:') { const sw = navigator.serviceWorker, had = !!sw.controller; sw.addEventListener('controllerchange', () => { if (!had) return; fresh = true; if (cur && cur.home) location.reload(); }); sw.register('./sw.js', { updateViaCache: 'none' }).then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {}); }
}
start();
})(window);
