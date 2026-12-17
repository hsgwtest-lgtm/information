/* 学習：1画面に1つのことだけ。上で見て・さわって、下で読む */
(function (G) {
'use strict';
const { $, el, esc, br, rich, icon, controls, Tags } = G.UI, S = G.STORE, TM = G.TERMS, { SEV, PRO } = G.FIGS, KAN = '一二三四五六七八九十', kan = n => n > 10 ? '十' + KAN[n - 11] : KAN[n - 1];
const isTask = s => !!(s.q || s.try || s.live || s.hunt || s.est || s.bad), done = n => !!(S.d.terms[n] && S.d.terms[n].done), left = t => { const r = S.term(t.n); return t.steps.map((s, i) => i).filter(i => isTask(t.steps[i]) && !r.ok[i]); };
const fuda = (n, c) => `<span class="fuda ${done(n) ? 'on' : ''} ${c || ''}">${kan(n)}</span>`;
class Lesson {
  constructor(app, n, i) {
    this.app = app; this.t = TM[n - 1]; this.r = S.term(n); this.root = el(`<div class="les"><div class="lh">${fuda(n, 'sm')}<div><h2>${esc(this.t.t)}</h2><div class="dots">${this.t.steps.map((s, k) => `<button type="button" data-k="${k}" aria-label="${k + 1}枚目"></button>`).join('')}</div></div></div><div class="scroll pad" id="lsc"></div><div class="lf"><button type="button" class="btn sec" data-a="prev">${icon('back')}<span>戻る</span></button><button type="button" class="btn" data-a="next"><span>次へ</span>${icon('next')}</button></div></div>`);
    this.sc = this.root.querySelector('#lsc'); this.ft = this.root.querySelector('.lf'); this.root.querySelector('[data-a=prev]').onclick = () => { G.SND.tap(); this.i ? this.show(this.i - 1) : app.back(); }; this.nx = this.root.querySelector('[data-a=next]'); this.nx.onclick = () => this.next(); this.root.querySelectorAll('.dots button').forEach(b => { b.onclick = () => { G.SND.tap(); this.show(+b.dataset.k); }; });
    this.i = i == null ? Math.min(this.r.at || 0, this.t.steps.length - 1) : i;
  }
  next() { G.SND.wake(); if (this.i < this.t.steps.length - 1) { G.SND.tap(); this.show(this.i + 1); } else this.finish(); }
  dots() { this.root.querySelectorAll('.dots button').forEach((b, k) => { const s = this.t.steps[k]; b.className = (k === this.i ? 'cur ' : '') + (k < this.i || (this.r.seen || 0) >= k ? 'seen ' : '') + (isTask(s) ? 'task ' : '') + (this.r.ok[k] ? 'ok' : ''); if (k === this.i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
  pass() { const i = this.i; if (!this.r.ok[i]) { this.r.ok[i] = 1; S.save(); } this.dots(); this.ready(); }
  ready() { const s = this.t.steps[this.i], ok = !isTask(s) || this.r.ok[this.i], last = this.i === this.t.steps.length - 1; this.nx.className = 'btn' + (ok ? '' : ' sec'); this.ft.classList.toggle('ok', !!ok); this.nx.querySelector('span').textContent = last ? (s.end ? '修了する' : '札を返す') : ok ? '次へ' : 'とばす'; }
  close() { clearInterval(this.ht); if (this.b) { this.b.close(); this.b = null; } this.app.stage(null); Tags.set(null, []); this.app.tapper = null; this.app.w.focus(null); this.ring(null); }
  show(i) {
    const s = this.t.steps[i], a = this.app, w = a.w, keep = s.q && this.i !== undefined && this.b0; clearInterval(this.ht); this.i = i; this.r.at = i; this.r.seen = Math.max(this.r.seen || 0, i); S.d.last = this.t.n; S.save(); a.tapper = null; this.ring(null); Tags.set(null, []);
    if (!keep) { if (this.b) { this.b.close(); this.b = null; } a.pl.stop(); w.focus(null); if (!s.fig) a.stage(null); } else if (a.pl.rec) { a.pl.on = false; a.pl.box.hidden = true; a.pl.say(null); w.focus(null); }
    const c = this.sc, ft = this.ft; c.textContent = ''; c.scrollTop = 0; ft.className = 'lf'; ft.querySelectorAll('.run').forEach(b => b.remove()); if (s.h) c.append(el(`<h3>${br(s.h)}</h3>`)); if (s.b) c.append(el(`<p class="tx">${rich(s.b)}</p>`)); this.b0 = !s.q;
    if (s.run) { const [id, p, o] = s.run; this.b = new G.Bench(a, id, { p, ctl: [], slow: s.slow, cam: s.cam, ovl: s.ovl, nochart: 0 }); if (s.o) this.rate = s.o.rate; this.b.view(); c.append(this.b.root); this.auto(); }
    else if (s.st) { this.b = new G.Bench(a, s.st[0], { p: s.st[1], ctl: [], cam: s.cam, ovl: s.ovl }); this.b.view(); }
    else if (s.fig) { const f = G.FIGS.fig(s.fig, Object.assign({ split: 1 }, s.o)); a.stage(f); if (f.low) c.append(f.low); if (s.tool) c.append(G.FIGS.fig(s.tool)); w.go('gate'); }
    else if (s.try) this.doTry(s, c); else if (s.live) this.doLive(s, c); else if (s.q) { if (i && !keep && !this.b) this.ctx(i - 1); this.doQ(s, c); } else if (s.hunt) this.doHunt(s, c); else if (s.est) this.doEst(s, c); else if (s.bad) this.doBad(s, c); else if (s.sum) this.doSum(s, c); else if (s.link) { w.go('desk'); const b = el(`<button type="button" class="btn wide">${icon('sheet')}<span>アセス表を開く</span></button>`); b.onclick = () => a.go('ra'); c.append(b); }
    this.dots(); this.ready(); a.layout();
  }
  /* 途中から開いたテスト：直前に見ていた場面を出しておく */
  ctx(i) { for (let k = i; k >= 0; k--) { const s = this.t.steps[k]; if (s.fig) { this.app.stage(G.FIGS.fig(s.fig, Object.assign({ split: 1 }, s.o))); return; } const v = s.run || s.st || s.try || s.live; if (v) { this.b = new G.Bench(this.app, v[0], { p: v[1], ctl: [] }); this.b.view(); return; } } this.app.w.go('gate'); }
  auto() { const b = this.b, t = setTimeout(() => { if (this.b === b) { b.run(); if (this.rate) { this.app.pl.o.rate = this.rate; this.rate = 0; } } }, G.calm() ? 60 : 620); clearTimeout(this.at); this.at = t; }
  stamp(c, t) { if (c.querySelector('.stamp')) return; const e = el(`<p class="stamp"><b>合格</b>${t ? `<span>${rich(t)}</span>` : ''}</p>`); c.append(e); G.SND.good(); this.pass(); setTimeout(() => e.scrollIntoView({ block: 'nearest', behavior: G.calm() ? 'auto' : 'smooth' }), 60); }
  hint(c, t) { if (!t) return; const d = el(`<details class="hint"><summary>ヒント</summary><p>${rich(t)}</p></details>`); c.append(d); }
  doTry(s, c) {
    const [id, p, o] = s.try, msg = el('<div aria-live="polite"></div>'); this.b = new G.Bench(this.app, id, { p, ctl: o.ctl, multi: o.multi, btn: o.btn, foot: b => { this.ft.classList.add('go'); this.nx.before(b); }, reveal: e => e.scrollIntoView({ block: 'nearest' }), change: () => { msg.textContent = ''; }, on: (r, q, good, all) => { const v = o.ok(r, q, good, all); msg.textContent = ''; if (v === true) this.stamp(msg); else if (v) { msg.append(el(`<p class="fb">${rich(v)}</p>`)); msg.scrollIntoView({ block: 'nearest', behavior: G.calm() ? 'auto' : 'smooth' }); } } });
    this.b.view(); c.append(this.b.root, msg); this.hint(c, o.hint);
  }
  doLive(s, c) {
    const [id, p, o] = s.live, msg = el('<div aria-live="polite"></div>'); let k = 0; const ls = o.need && el(`<ol class="need">${o.need.map(n => `<li>${esc(n)}</li>`).join('')}</ol>`);
    this.b = new G.Bench(this.app, id, { p, ctl: o.ctl || [], noact: o.noact, reset: () => { k = 0; ls && ls.querySelectorAll('li').forEach(q => { q.className = ''; }); msg.textContent = ''; }, on: (m, q, a) => {
      if (o.seq) { if (a === o.seq[k]) { ls.children[k].className = 'ok'; k++; if (k === 3) msg.replaceChildren(el('<p class="fb g">戻しても、羽根は止まったままです。</p>')); if (k === o.seq.length) this.stamp(msg); } else if (a === o.seq[0]) { k = 1; ls.querySelectorAll('li').forEach((x, n) => { x.className = n ? '' : 'ok'; }); } }
      else if (o.once) { if (m.acc || m.done) this.stamp(msg, m.acc ? 'けがをするのは、ここだけにしましょう。何が残っていたのかを、次で見ます。' : 'みごとです。次で、手順の意味を確かめます。'); }
      else { const v = o.ok(m, q, a); if (v === true) this.stamp(msg); else if (v) msg.replaceChildren(el(`<p class="fb">${rich(v)}</p>`)); }
    } }); this.b.view(); this.app.dots(this.b); if (ls) c.append(ls); c.append(this.b.root, msg); this.hint(c, o.hint);
  }
  doQ(s, c) {
    const h = el(`<p class="qq">${rich(s.q).replace(/([、。」])(?=.)/g, '$1<wbr>')}</p>`), L = el(`<div class="qa">${s.a.map((t, k) => `<button type="button" data-k="${k}"><i></i><span>${esc(t)}</span></button>`).join('')}</div>`), out = el('<div aria-live="polite"></div>'); c.append(h, L, out); const fin = () => { L.querySelectorAll('button').forEach(b => { b.disabled = true; if (+b.dataset.k === s.c) b.className = 'ok'; }); out.replaceChildren(el(`<p class="ex">${rich(s.w)}</p>`)); };
    L.querySelectorAll('button').forEach(b => { b.onclick = () => { G.SND.wake(); if (+b.dataset.k === s.c) { G.SND.good(); fin(); this.pass(); setTimeout(() => out.scrollIntoView({ block: 'nearest', behavior: G.calm() ? 'auto' : 'smooth' }), 60); } else { G.SND.bad(); b.className = 'ng'; b.disabled = true; } }; }); if (this.r.ok[this.i]) fin();
  }
  /* さわって探す */
  ring(p) { const w = this.app.w; if (this.rg) { this.rg.parent && this.rg.parent.remove(this.rg); this.rg = null; w.need = true; } if (!p) return; const T = G.THREE, m = new T.Mesh(new T.TorusGeometry(0.16, 0.022, 6, 24), new T.MeshBasicMaterial({ color: G.KIT.lin('#ff4b00'), depthTest: false, transparent: true })); m.position.set(...p); m.renderOrder = 9; w.st.cell.g.add(m); m.quaternion.copy(w.cam.quaternion); this.rg = m; w.need = true; }
  doHunt(s, c) {
    const a = this.app, w = a.w, H = G.HUNT, got = new Set(this.r.hunt || []), st = w.st.cell, L = el('<div class="hunt"></div>'), n = el('<p class="cnt" aria-live="polite"></p>'), b = el('<button type="button" class="btn sec sm">ヒントを見る</button>'); w.go('cell'); st.apply({ sc: 'I', fence: 1, door: 'sw' }); st.frame(st.loop[0]);
    const draw = (last) => { n.innerHTML = `見つけた数 <b>${got.size}</b> / 7`; L.textContent = ''; [...got].reverse().forEach(k => { const h = H[k]; L.append(el(`<div class="${k === last ? 'new' : ''}">${G.FIGS.tri(h.k)}<p><b>${esc(h.n)}</b>${esc(h.w)}</p></div>`)); }); Tags.set(st, [...got].map(k => ({ at: [H[k].at[0], H[k].at[1] + 0.06, H[k].at[2]], h: esc(H[k].n), c: 'mini' }))); b.hidden = got.size >= 7; w.need = true; if (got.size >= 5) this.pass(); };
    a.tapper = (x, y) => { let best = null; H.forEach((h, k) => { const p = w.toScreen(st, h.at), d = Math.hypot(p[0] - x, p[1] - y); if (!got.has(k) && d < 46 && (!best || d < best.d)) best = { k, d }; }); if (best) { got.add(best.k); this.r.hunt = [...got]; S.save(); G.SND.good(); this.ring(null); draw(best.k); } else { G.SND.tap(); } return true; };
    b.onclick = () => { const k = H.findIndex((h, i) => !got.has(i)); if (k < 0) return; G.SND.tap(); const p = w.toScreen(st, H[k].at); this.ring(H[k].at); setTimeout(() => this.ring(null), 1800); if (p[1] > w.vh || p[1] < 0) w.go('cell'); }; c.append(n, b, L); draw();
  }
  doEst(s, c) {
    const e = s.est, v = { s: null, p: null }, out = el('<div aria-live="polite"></div>'), [id, p] = e.run; this.b = new G.Bench(this.app, id, { p, ctl: [], quiet: 1, nochart: 1 }); this.b.view(); this.auto();
    const g = controls([{ k: 's', t: 'seg', n: 'ひどさ', o: SEV.map((t, i) => [i, t]) }, { k: 'p', t: 'seg', n: '起こりやすさ', o: PRO.map((t, i) => [i, t]) }], v, () => { if (v.s == null || v.p == null) return; const n = G.ST.MX[v.p][v.s], R = G.FIGS.PRI[n], ok = e.s.includes(v.s) && e.p.includes(v.p); out.textContent = ''; out.append(el(`<p class="score ${R[2]}"><b>${n}</b><span>優先度 ${R[0]}</span></p>`)); if (ok) { out.append(el(`<p class="ex">${rich(e.w)}</p>`)); this.stamp(out); } else out.append(el(`<p class="fb">${!e.s.includes(v.s) ? (v.s > Math.max(...e.s) ? 'いちばんひどい場合を、もう一度思いうかべてください。' : 'そこまでひどくなるでしょうか。力と速さを見てください。') : (v.p > Math.max(...e.p) ? '作業の回数から見て、もう少し起こりやすそうです。' : '作業の回数と、避けられるかどうかを、もう一度見てください。')}</p>`)); }); c.append(g, out);
  }
  doBad(s, c) {
    const B = G.BAD, on = new Set(), L = el('<div class="bads"></div>'), b = el('<button type="button" class="btn run"><span>答え合わせ</span></button>'), msg = el('<div aria-live="polite"></div>'); this.app.w.go('desk'); let chk = this.r.ok[this.i];
    const P = G.FIGS.PRI, bd = x => `<em class="${P[x[2]][2]}">${x[2]}</em>${x[0]}・${x[1]}`; const draw = () => { L.textContent = ''; B.forEach((r, k) => { const right = on.has(k) === !!r.x, e = el(`<button type="button" aria-pressed="${on.has(k)}" class="${chk ? (right || chk === 1 ? 'ok' : 'ng') : ''}"><b>${k + 1} ${esc(r.t)}</b><span>前 ${bd(r.b)}</span><span>対策 ${esc(r.m)}</span><span>後 ${bd(r.a)}</span>${chk && (right || chk === 1) ? `<small><u>${r.x ? 'おかしい' : '正しい'}</u>${esc(r.w)}</small>` : chk ? '<small><u>もう一度</u>見直してください。</small>' : ''}</button>`); e.onclick = () => { if (chk === 1) return; chk = 0; on.has(k) ? on.delete(k) : on.add(k); G.SND.tap(); msg.textContent = ''; draw(); }; L.append(e); }); };
    if (chk) { B.forEach((r, k) => r.x && on.add(k)); chk = 1; } b.onclick = () => { const ok = B.every((r, k) => on.has(k) === !!r.x); chk = ok ? 1 : 2; draw(); msg.textContent = ''; if (ok) this.stamp(msg, 'この4つは、実際の表でもよく見かけます。'); else { G.SND.bad(); msg.append(el('<p class="fb">まちがえた行だけ、赤くしました。</p>')); L.scrollIntoView({ block: 'start' }); } }; draw(); c.append(L, b, msg);
  }
  doSum(s, c) {
    this.app.w.go('gate'); c.append(el('<h3>まとめ</h3>'), el(`<ul class="sum">${s.sum.map(t => `<li>${rich(t)}</li>`).join('')}</ul>`)); if (s.end) c.append(el('<p class="nb">この道場の稽古は、法令で決められた特別教育の代わりにはなりません。</p>')); const L = left(this.t);
    if (L.length) { const e = el(`<div class="rest"><p>まだ終わっていない課題が ${L.length} つあります。</p></div>`); L.forEach(k => { const q = this.t.steps[k], b = el(`<button type="button" class="btn sec sm">${esc(q.h || '問題：' + q.q.replace(/\*/g, '').slice(0, 16) + '…')}</button>`); b.onclick = () => this.show(k); e.append(b); }); c.append(e); }
  }
  finish() {
    const t = this.t, L = left(t); if (L.length) { G.UI.toast('残っている課題へ移ります'); this.show(L[0]); return; } const first = !this.r.done; if (first) { const d = new Date(); this.r.done = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } this.r.at = 0; S.save(); this.app.finish(t, first);
  }
}
G.Lesson = Lesson; G.LES = { done, left, fuda, kan, isTask };
})(window);
