/* 画面の部品：文章の飾り、操作の列、記録の再生、3Dの上に出す札 */
(function (G) {
'use strict';
const S = G.SIM, $ = q => document.querySelector(q), esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
/* 見出しは、読点の所で折り返す */
const br = t => esc(t).replace(/([、。：・）」])(?=.)/g, '$1<wbr>').replace(/(.)(?=[（「])/g, '$1<wbr>'), el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const IC = {
  back: '<path d="M15 4l-8 8 8 8"/>', next: '<path d="M9 4l8 8-8 8"/>', play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z" fill="currentColor" stroke="none"/>', again: '<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/>', snd: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>', moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M4.5 12.5l5 5 10-11"/>', more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>', sheet: '<path d="M4 4h16v16H4zM4 9h16M4 14.5h16M10 9v11"/>', book: '<path d="M4 5c3-1 6-.6 8 1 2-1.6 5-2 8-1v13c-3-1-6-.6-8 1-2-1.6-5-2-8-1zM12 6v13"/>', tag: '<path d="M7 3h10v18H7zM10 7.5h4M10 11h4M12 3V1.5"/>', dl: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', print: '<path d="M7 9V4h10v5M5 9h14v7h-2.5M7.5 16H5M7.5 13.5h9V20h-9z"/>', edit: '<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>', trash: '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10.5 10.5v6M13.5 10.5v6"/>', calc: '<path d="M5 3h14v18H5zM8 6.5h8v3H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01"/>', scale: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z"/>', ppl: '<circle cx="8.5" cy="8" r="3"/><path d="M3 19.5c0-3.6 2.4-5.6 5.5-5.6s5.5 2 5.5 5.6M15.5 5.6a2.6 2.6 0 0 1 0 5M17 14.2c2.5.4 4 2.2 4 5.3"/>', up: '<path d="M12 20V9M7.5 13.5L12 9l4.5 4.5M5 4.5h14"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" class="i" aria-hidden="true">${IC[n] || ''}</svg>`;

/* ---------------- 操作の列 ----------------
   c：{k 名前, t 種類(seg,tog,rng), n 見出し, o 選択肢, min,max,step, f 表示, c 対策の段, d ひとこと, on(p) 出す条件} */
const CATS = ['', '本質', '防護', '情報'];
function controls(list, p, on) {
  const box = el('<div class="ctl"></div>'), up = [];
  for (const c of list) {
    let r;
    if (c.t === 'seg') { r = el(`<div class="cr"><span class="cn">${esc(c.n)}</span><div class="seg" role="group" aria-label="${esc(c.n)}">${c.o.map(([v, n]) => `<button type="button" data-v="${v}">${esc(n)}</button>`).join('')}</div></div>`); r.querySelectorAll('button').forEach(b => { b.onclick = () => { const v = b.dataset.v; p[c.k] = isNaN(+v) || v === '' ? v : +v; go(c); }; }); up.push(() => r.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(p[c.k]) === b.dataset.v))); }
    else if (c.t === 'tog') { r = el(`<button type="button" class="tog"><i>${icon('check')}</i><span>${c.c ? `<em class="cat c${c.c}">${CATS[c.c]}</em>` : ''}<b>${esc(c.n)}</b>${c.d ? `<small>${esc(c.d)}</small>` : ''}</span></button>`); const von = c.v ? c.v[1] : 1, vof = c.v ? c.v[0] : 0; r.onclick = () => { p[c.k] = p[c.k] === von ? vof : von; go(c); }; up.push(() => r.setAttribute('aria-pressed', p[c.k] === von)); }
    else { r = el(`<label class="cr rng"><span class="cn">${esc(c.n)}</span><output></output><input type="range" min="${c.min}" max="${c.max}" step="${c.step}"></label>`); const i = r.querySelector('input'), o = r.querySelector('output'); i.oninput = () => { p[c.k] = +i.value; go(c); }; up.push(() => { i.value = p[c.k]; o.innerHTML = c.f(p[c.k]); i.style.setProperty('--p', ((p[c.k] - c.min) / (c.max - c.min) * 100) + '%'); }); }
    if (c.on) up.push(() => { r.hidden = !c.on(p); }); box.append(r);
  }
  const sync = () => up.forEach(f => f()), go = c => { if (c.set) c.set(p); sync(); G.SND.tap(); on && on(c.k); }; sync(); box.sync = sync; return box;
}

/* ---------------- 記録の再生 ---------------- */
const KIND = { src: ['危険源', 'k-src'], sit: ['危険状態', 'k-sit'], evt: ['危険事象', 'k-evt'], harm: ['危害', 'k-harm'], stop: ['止まった', 'k-stop'], safe: ['無事', 'k-safe'], note: ['', 'k-note'], ok: ['よし', 'k-safe'] };
const mixF = (a, b, u) => { if (typeof a === 'number') return typeof b === 'number' ? a + (b - a) * u : a; if (Array.isArray(a)) return Array.isArray(b) ? a.map((v, i) => v + (b[i] - v) * u) : a; return a; };
class Player {
  constructor(w) { this.w = w; this.st = null; this.rec = null; this.on = false; this.box = $('#play'); this.cap = $('#cap'); }
  load(st, rec, o) {
    o = o || {}; this.stop(true); this.st = st; this.rec = rec; this.t = 0; this.o = o; this.slow = !!o.slow; this.hold = 0; this.ei = 0; this.on = true; this.done = false; st.mark && st.mark(null); this.ui(); this.show(); this.say(null);
  }
  stop(quiet) { this.on = false; this.rec = null; this.box.hidden = true; this.say(null); this.w.focus(null); if (this.st && this.st.mark && !quiet) this.st.mark(null); G.SND.run(0); }
  rate() { if (!this.slow) return this.o.rate || 1; const h = this.rec.hit, t = this.t, r = this.o.srate || 0.16; if (this.o.all) return this.rec.tc == null || (t > this.rec.tc - 0.06 && t < Math.max(this.rec.ts, this.rec.th) + 0.06) ? r : 0.6; if (h) return t > h.t - 0.7 && t < h.t + 0.12 ? r : t < h.t - 0.7 ? 1.15 : 0.6; const k = this.rec.E.find(e => (e.k === 'stop' || e.k === 'evt') && t > e.t - 0.35 && t < e.t + 0.5); return k ? 0.35 : 1.3; }
  tick(dt) {
    if (!this.rec) return; if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0 && this.slow) this.w.focus(null); return; } if (!this.on) return;
    const R = this.rec, t0 = this.t; let t = Math.min(R.T, t0 + dt * this.rate());
    if (this.slow) { const e = R.E[this.ei]; if (e && e.t <= t + 1e-6) { t = Math.max(t0, e.t); this.ei++; this.say(e); this.hold = Math.min(3.4, 0.9 + e.s.length * 0.052); this.spot(e); if (R.hit && e.k === 'evt' && e.t >= R.hit.t - 1e-6 && this.st.pt) this.w.zoomAt(this.st.id, this.st.pt(e.at), this.st.zw || 1.6, 0.6); } }
    else { let e = null; while (this.ei < R.E.length && R.E[this.ei].t <= t) e = R.E[this.ei++]; if (e) this.say(e); }
    const h = R.hit; if (h && t0 < h.t && t >= h.t) { G.SND.hit(); if (this.st.mark) this.st.mark(h); } const s = R.E.find(e => e.k === 'stop' && e.t > t0 && e.t <= t); if (s) G.SND.stop();
    this.t = t; this.show(); if (t >= R.T) { this.on = false; this.done = true; G.SND.run(0); this.w.focus(null); this.btn(); this.o.end && this.o.end(R); }
  }
  spot(e) { const p = this.st.spot; if (!p || !e.at) return; const L = []; if (p.robot && (e.k === 'src' || e.k === 'evt' || e.k === 'harm' || e.k === 'stop')) L.push(...p.robot); if (p.man && e.k !== 'src' && e.k !== 'stop') L.push(...p.man); if (p.hand && e.k !== 'src') L.push(...p.hand); if (p.tool && e.k !== 'sit') L.push(...p.tool); if (p.cur && (e.k === 'sit' || e.k === 'note')) L.push(...p.cur); if (p.part) L.push(...p.part, ...(p.car || [])); if (e.k === 'stop' && p.door && e.s.includes('扉')) L.push(...p.door); if (p.lock && e.s.includes('錠')) L.push(...p.lock, ...p.post); if (L.length) this.w.focus(L); }
  show() {
    const R = this.rec, F = R.F, x = this.t / S.DT, i = Math.min(F.length - 1, Math.floor(x)), a = F[i], b = F[Math.min(F.length - 1, i + 1)], u = x - i; let f = a; if (b !== a && u > 0.001) { f = {}; for (const k in a) f[k] = mixF(a[k], b[k], u); if (a.h !== undefined && a.r) { f.h = a.h; f.n = a.n; f.l = a.l; } if (a.w !== undefined) { f.w = a.w; f.l = a.l; } }
    this.st.frame(f, this.t); this.f = f; this.w.need = true; if (this.bar) { this.bar.style.width = (this.t / R.T * 100) + '%'; } if (this.o.tick) this.o.tick(this.t, f, R); if (f.v !== undefined && this.on && this.st.id === 'cell') G.SND.run(Math.min(1, f.v / 1.2) * 0.9);
  }
  /* 寄っていたカメラを、元の位置へ戻す */
  wide() { if (this.w.free) this.w.go(this.w.view); }
  seek(u) { const R = this.rec; if (!R) return; this.wide(); this.t = S.clamp(u, 0, 1) * R.T; this.on = false; this.hold = 0; this.w.focus(null); this.ei = R.E.findIndex(e => e.t > this.t); if (this.ei < 0) this.ei = R.E.length; const e = R.E[this.ei - 1]; this.say(e || null); this.st.mark && this.st.mark(R.hit && this.t >= R.hit.t ? R.hit : null); this.show(); this.btn(); }
  toggle() { if (!this.rec) return; if (this.done || this.t >= this.rec.T) { this.wide(); this.t = 0; this.ei = 0; this.done = false; this.st.mark && this.st.mark(null); this.on = true; } else if (this.hold > 0) { this.hold = 0; this.w.focus(null); this.on = true; } else this.on = !this.on; if (!this.on) G.SND.run(0); this.btn(); }
  say(e) { const c = this.cap; if (!e) { c.hidden = true; c.textContent = ''; return; } const k = KIND[e.k] || KIND.note, s = e.s.replace(/^(危険源|危険状態|危険事象|危害)：/, ''); c.hidden = false; c.innerHTML = (k[0] ? `<em class="${k[1]}">${k[0]}</em>` : '') + `<span>${esc(s)}</span>`; }
  btn() { const b = this.box.querySelector('[data-a=pp]'); if (b) { b.innerHTML = icon(this.done ? 'again' : this.on ? 'pause' : 'play'); b.setAttribute('aria-label', this.done ? 'もう一度' : this.on ? '止める' : '動かす'); } const s = this.box.querySelector('[data-a=slow]'); if (s) s.setAttribute('aria-pressed', this.slow); }
  ui() {
    const R = this.rec, B = this.box; B.hidden = false; B.innerHTML = `<button type="button" data-a="pp"></button><div class="tl" role="slider" tabindex="0" aria-label="時間" aria-valuemin="0" aria-valuemax="100"><i></i>${R.E.filter(e => e.k !== 'src').map(e => `<u class="${(KIND[e.k] || KIND.note)[1]}" style="left:${Math.min(99, e.t / R.T * 100)}%"></u>`).join('')}</div><button type="button" data-a="slow" class="sl">スロー</button>`; this.bar = B.querySelector('.tl i');
    B.querySelector('[data-a=pp]').onclick = () => this.toggle(); B.querySelector('[data-a=slow]').onclick = () => { this.slow = !this.slow; G.SND.tap(); this.wide(); if (this.slow) { this.t = 0; this.ei = 0; this.done = false; this.on = true; this.hold = 0; this.st.mark && this.st.mark(null); this.say(null); } else { this.w.focus(null); this.hold = 0; } this.btn(); };
    const tl = B.querySelector('.tl'), at = e => { const r = tl.getBoundingClientRect(); this.seek((e.clientX - r.left) / r.width); }; tl.onpointerdown = e => { tl.setPointerCapture(e.pointerId); tl.drag = 1; at(e); }; tl.onpointermove = e => { if (tl.drag) at(e); }; tl.onpointerup = tl.onpointercancel = () => { tl.drag = 0; }; tl.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { this.seek(this.t / this.rec.T + (e.key === 'ArrowRight' ? 0.02 : -0.02)); e.preventDefault(); } }; this.btn();
  }
}

/* ---------------- 3Dの点についてくる札 ---------------- */
const Tags = { list: [], st: null, set(st, L) { const b = $('#tags'); b.textContent = ''; this.st = st; this.list = (L || []).map(t => { const e = el(`<div class="tg ${t.c || ''}"></div>`); e.innerHTML = t.h; b.append(e); return Object.assign({ e }, t); }); this.k = ''; }, put(w) { if (!this.list.length) return; for (const t of this.list) { const p = w.toScreen(this.st, t.at), q = t.e; q.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; q.style.visibility = p[2] < 1 && p[1] > 20 && p[1] < w.vh + 10 ? '' : 'hidden'; } } };
let tt = 0; const toast = (t, bad) => { const b = $('#toast'); b.innerHTML = rich(t); b.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => { b.className = ''; }, 3200); };
/* 確認の窓。ok を押すと true */
const ask = (h, o) => new Promise(res => { o = o || {}; const m = $('#modal'), end = v => { m.hidden = true; m.textContent = ''; removeEventListener('keydown', key); res(v); }, key = e => { if (e.key === 'Escape') end(null); }; m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${h}<div class="mbtn"><button type="button" class="btn sec" data-v="0">${esc(o.no || 'やめる')}</button>${o.yes === null ? '' : `<button type="button" class="btn ${o.bad ? 'bad' : ''}" data-v="1">${esc(o.yes || 'はい')}</button>`}</div></div>`; m.hidden = false; m.onclick = e => { if (e.target === m) end(null); }; m.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => end(b.dataset.v === '1' ? (o.get ? o.get(m) : true) : null); }); addEventListener('keydown', key); o.init && o.init(m, end); const f = m.querySelector('input,textarea'); if (f && o.focus) f.focus(); });
G.UI = { $, el, esc, br, rich, icon, controls, Player, Tags, toast, ask, KIND };
})(window);
