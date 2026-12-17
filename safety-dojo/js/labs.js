/* 体感機の操作盤：えらべる対策、試したあとの説明、グラフ */
(function (G) {
'use strict';
const S = G.SIM, { $, el, esc, rich, icon, controls, Player, Tags } = G.UI, mm = v => `${Math.round(v * 1000)}<small>mm</small>`, ms = v => `${v.toFixed(2)}<small>秒</small>`;
const CC = [
  { k: 'sc', t: 'seg', n: '場面', o: [['A', '横切る'], ['B', '詰まりを直す'], ['C', '中に人がいる'], ['D', '動きを教える']], set: p => { if (p.sc === 'C' || p.sc === 'D') { p.fence = 1; if (p.door === 'none') p.door = 'sw'; } } },
  { k: 'out', t: 'tog', c: 1, n: '柵の外から直せるようにする', d: '中へ入る用事をなくす', on: p => p.sc === 'B', set: p => { if (p.out) { p.fence = 1; if (p.door === 'none') p.door = 'sw'; } } },
  { k: 'v', t: 'tog', v: [1, 0.21], c: 1, n: 'ゆっくり動かす', d: '1200 → 250 mm/s' },
  { k: 'fence', t: 'tog', c: 2, n: '柵で囲う', on: p => p.sc === 'A' || p.sc === 'B', set: p => { if (p.fence) { if (p.door === 'none') p.door = 'plain'; } else { p.door = 'none'; p.out = 0; } } },
  { k: 'door', t: 'seg', n: '扉', o: [['plain', '扉だけ'], ['sw', '開けたら止まる'], ['cheat', 'スイッチをだます']], on: p => p.fence && !p.out && p.sc === 'B' },
  { k: 'reset', t: 'seg', n: '再び動かす', o: [['auto', '扉が閉まったら'], ['man', '外のボタンで']], on: p => p.fence && p.door === 'sw' && !p.out && p.sc === 'B' },
  { k: 'scan', t: 'tog', c: 2, n: '見張りセンサ', d: '人を見つけると、動かさない', on: p => p.sc === 'A' || p.sc === 'C' },
  { k: 'lock', t: 'tog', c: 2, n: '自分の錠をかけて入る', d: '外すまで、だれも起動できない', on: p => p.sc === 'C' },
  { k: 'lock', id: 'lockT', x: 1, t: 'tog', c: 2, n: '自分の錠をかけて入る', d: '外すまで、だれも起動できない' },
  { k: 'en', t: 'tog', c: 2, n: 'はなすと止まるスイッチ', on: p => p.sc === 'D' },
  { k: 'sign', t: 'tog', c: 3, n: '「立入禁止」の標識' },
  { k: 'edu', t: 'tog', c: 3, n: '「近づかない」と教育する' },
];
const cellRes = (r, p) => {
  const many = r.tries > 1, sp = r.hit && r.hit.v;
  if (r.hit) { const soft = (p.sign || p.edu) && !p.fence && !p.scan ? '標識や教育だけでは、急いでいる人は止まらない。' : ''; return { ok: 0, h: `${r.hit.part}に当たった`, b: `ぶつかる速さは ${sp.toFixed(sp < 0.5 ? 2 : 1)} m/s。${r.hit.clamp ? 'コンベヤとの間にはさまれている。' : ''}${many ? `24通りのタイミングのうち ${r.bad}通りで当たる。見せているのは、いちばん悪い回。` : ''}${soft}` }; }
  if (p.sc === 'D') return { ok: 1, h: `${Math.round(r.min * 100)} cm 手前で止まった`, b: r.min < 0.12 ? '当たらなかったが、すれすれ。反応が少し遅れたら、当たっている。' : '気づいてから止まるまでに、腕が進む距離が短い。' };
  return { ok: 1, h: '当たらなかった', b: many ? '24通りの、どのタイミングでも当たらない。' : '' };
};
/* 光カーテン：手と機械の競争 */
function race(p, r) {
  const a = (r.th - r.td), b = p.T, mx = Math.max(a, b, 0.1) * 1.25, x = v => 92 + v / mx * 240, g = el(`<div class="chart"><svg viewBox="0 0 348 92" role="img" aria-label="手がとどくまで ${a.toFixed(2)} 秒、機械が止まるまで ${b.toFixed(2)} 秒"><text x="0" y="27">手がとどく</text><rect x="92" y="12" width="${x(a) - 92}" height="22" class="cb"/><text x="${Math.min(x(a) + 5, 306)}" y="28" class="n">${a.toFixed(2)}秒</text><text x="0" y="61">機械が止まる</text><rect x="92" y="46" width="${x(b) - 92}" height="22" class="${b > a + 1e-6 ? 'cr' : 'cg'}"/><text x="${Math.min(x(b) + 5, 306)}" y="62" class="n">${b.toFixed(2)}秒</text><line x1="92" x2="92" y1="4" y2="76" class="cur"/><text x="92" y="89" class="s">見つけた瞬間</text></svg></div>`), c = g.querySelector('.cur');
  g.tick = t => { const q = S.clamp(x(t - r.td), 92, 340); c.setAttribute('x1', q); c.setAttribute('x2', q); }; return g;
}
/* 接触：力のグラフ */
function force(p, r) {
  const W = 340, H = 150, mx = Math.max(300, r.lim * Math.max(r.mt, 1) * 1.15, r.pk * 1.08), T = p.clamp ? 1.2 : 0.4, x = t => 34 + t / T * (W - 40), y = f => H - 22 - f / mx * (H - 34), L = [[0, r.lim * Math.max(r.mt, 1)], [0.5, r.lim * Math.max(r.mt, 1)], [0.5, r.lim], [T, r.lim]].filter(q => q[0] <= T + 1e-9), pts = r.cv.filter(q => q[0] <= T);
  if (T < 0.5) L.splice(1, 9, [T, r.lim * Math.max(r.mt, 1)]);
  const g = el(`<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="当たった力の変化。いちばん強い力は ${Math.round(r.pk)} ニュートン"><line x1="34" x2="${W - 6}" y1="${y(0)}" y2="${y(0)}" class="ax"/>${[100, 200, 300, 400, 600, 800, 1000].filter(v => v < mx && (mx < 650 || v % 200 === 0)).map(v => `<line x1="34" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="gr"/><text x="30" y="${y(v) + 4}" class="e">${v}</text>`).join('')}<text x="30" y="${y(0) + 4}" class="e">0</text><text x="4" y="11" class="s">N</text>${r.mt ? `<polyline points="${L.map(q => x(q[0]) + ',' + y(q[1])).join(' ')}" class="lm"/><text x="${W - 8}" y="${y(L[L.length - 1][1]) - 5}" class="e l">目安 ${L[L.length - 1][1]} N</text>` : ''}<polyline points="${pts.map(q => x(q[0]).toFixed(1) + ',' + y(q[1]).toFixed(1)).join(' ')}" class="cv ${r.okP && r.okH ? '' : 'b'}"/><circle r="5" class="dot" cx="${x(0)}" cy="${y(0)}"/><text x="${W - 8}" y="${H - 6}" class="e">当たってからの時間（${T}秒まで）</text></svg></div>`), d = g.querySelector('.dot');
  g.tick = (t, f) => { const u = S.clamp(t - r.t0, 0, T); d.setAttribute('cx', x(u)); d.setAttribute('cy', y(Math.min(mx, f.f))); }; return g;
}
const L = {
  cell: {
    name: 'ロボットセル', desc: '人が入りこむ4つの場面で、対策を組みかえて試します。', terms: [1, 2, 3, 5, 7, 12], def: { sc: 'A', fence: 0, door: 'none', reset: 'man' }, ctl: CC, run: p => S.cell(p), res: cellRes,
    cam: p => ({ I: 'cell', A: 'cell', B: p.out ? 'cell' : 'cell/jam', C: 'cell/post', D: 'cell/teach' }[p.sc] || 'cell'), tags: (r, p) => r.hit ? [{ at: [r.hit.at[0], r.hit.at[1] + 0.28, r.hit.at[2]], h: `${r.hit.v.toFixed(r.hit.v < 0.5 ? 2 : 1)}<small>m/s</small>`, c: 'bad', from: r.hit.t }] : p.sc === 'D' ? [{ at: [r.near.at[0], r.near.at[1] + 0.25, r.near.at[2]], h: `${Math.round(r.min * 100)}<small>cm</small>`, c: r.min < 0.12 ? 'warn' : 'good', from: r.near.t }] : [],
  },
  curtain: {
    name: '光カーテン', desc: '手が光をさえぎってから、機械が止まるまでの競争です。', terms: [8], def: { S: 0.3, T: 0.2, d: 30 }, run: p => S.curtain(p), cam: () => 'curtain', chart: race, play: { srate: 0.1, all: 1 },
    ctl: [{ k: 'S', t: 'rng', n: '光カーテンの位置', min: 0.12, max: 0.8, step: 0.01, f: mm }, { k: 'T', t: 'rng', n: '止まるまでの時間', min: 0.06, max: 0.4, step: 0.01, f: ms }, { k: 'd', t: 'seg', n: '見つけられる太さ', o: [[14, '指 14 mm'], [30, '手 30 mm'], [40, '腕 40 mm']] }],
    res: (r, p) => r.safe ? { ok: 1, h: '間に合った', b: `手がとどいたとき、機械はもう止まっている。必要な距離 ${Math.round(r.need * 1000)} mm に対して ${Math.round(p.S * 1000)} mm。` } : r.race ? { ok: 0, h: '計算の距離に足りない', b: `今回は間に合った。でも、必要な距離は ${Math.round(r.need * 1000)} mm。` } : { ok: 0, h: '間に合わない', b: `機械が止まる前に、手がとどいた。必要な距離は、式で計算できる。` },
    tags: (r, p) => [{ at: [-1.05, 0.06, -0.48 + p.S / 2], h: mm(p.S), c: 'blue' }],
  },
  gap: {
    name: 'すき間', desc: '動く台と壁の間に、体のどこが残るかを試します。', terms: [6], def: { part: 'hand', gap: 0.05 }, run: p => S.gap(p), cam: () => 'gap',
    ctl: [{ k: 'part', t: 'seg', n: '間に入る部位', o: Object.keys(S.GAP).map(k => [k, S.GAP[k][0]]) }, { k: 'gap', t: 'rng', n: '止まったときのすき間', min: 0, max: 0.6, step: 0.005, f: mm }],
    res: (r, p) => r.safe ? { ok: 1, h: 'はさまれない', b: `${S.GAP[p.part][0]}に必要なすき間 ${r.need * 1000} mm に対して ${Math.round(p.gap * 1000)} mm。` } : r.hit ? { ok: 0, h: `${S.GAP[p.part][0]}がはさまれた`, b: `止まったときのすき間は ${Math.round(p.gap * 1000)} mm。これでは足りない。` } : { ok: 0, h: 'すれすれ', b: '服や手袋の厚みで、はさまれることがある。' },
    tags: (r, p) => [{ at: [-0.72 + p.gap, 1.46, 0.1], h: mm(p.gap), c: 'blue' }],
  },
  contact: {
    name: '接触', desc: '協働ロボットが体に当たったときの力を測ります。', terms: [6, 13], def: { part: 'hand', v: 0.5, M: 12, pad: 0, clamp: 0, lim: 120 }, run: p => S.contact(p), cam: () => 'contact', chart: force, play: { srate: 0.06 },
    ctl: [{ k: 'part', t: 'seg', n: '当たる所', o: [['head', '頭'], ['chest', '胸'], ['belly', '腹'], ['arm', '前腕'], ['hand', '手']] }, { k: 'v', t: 'rng', n: '速さ', min: 0.05, max: 1.5, step: 0.05, f: v => `${Math.round(v * 1000)}<small>mm/s</small>` }, { k: 'M', t: 'rng', n: '腕の動く部分の重さ', min: 4, max: 60, step: 2, f: v => `${v}<small>kg</small>` }, { k: 'pad', t: 'tog', c: 1, n: '先をやわらかくする', d: '厚いゴムのカバー' }, { k: 'clamp', t: 'tog', v: [0, 1], n: 'うしろに壁や台がある', d: '逃げられずに、はさまれる' }, { k: 'lim', t: 'rng', n: '止まるまでの押す力', min: 40, max: 250, step: 10, f: v => `${v}<small>N</small>`, on: p => p.clamp }],
    res: r => r.safe ? { ok: 1, h: `${Math.round(r.pk)} N：目安の中`, b: r.vmax ? `この条件なら、およそ ${Math.round(r.vmax * 1000)} mm/s までが目安の中。` : '' } : !r.mt ? { ok: 0, h: '頭に当ててはいけない', b: `${Math.round(r.pk)} N。頭や顔は、力の大きさに関係なく、当たらない配置にする。` } : { ok: 0, h: `${Math.round(r.okP ? r.hold : r.pk)} N：目安をこえた`, b: r.okP ? `押され続けるときの目安は ${r.lim} N。` : `当たった瞬間の目安は ${r.lim * r.mt} N。速さ、重さ、かたさのどれかを下げる。` }, tags: () => [],
  },
  ai: {
    name: 'AIの研究机', desc: 'カメラで見て動く腕が、見まちがえたときにどうなるかを試します。', terms: [14], def: {}, run: p => S.ai(p), cam: () => 'ai',
    ctl: [{ k: 'say', t: 'tog', c: 3, n: 'AIに「人に近づくな」と学ばせる' }, { k: 'lim', t: 'tog', c: 2, n: '動ける範囲を制限する', d: 'AIとは別の回路で、境目で止める' }, { k: 'spd', t: 'tog', c: 1, n: '速さを 250 mm/s までにする' }, { k: 'hold', t: 'tog', c: 2, n: 'はなすと止まるスイッチを持つ' }],
    res: (r, p) => r.hit ? { ok: 0, h: `${r.hit.part}に当たった`, b: `ぶつかる速さは ${r.hit.v.toFixed(2)} m/s。${p.say ? 'まちがえたのは「見えている物」のほう。約束を学ばせても、防げなかった。' : ''}${p.hold && !p.spd ? '手をはなしたが、速すぎて間に合わなかった。' : ''}` } : { ok: 1, h: '当たらなかった', b: p.lim ? 'AIがまちがえても、境目から先へは来ない。' : '気づいて止めるまでに、腕が少ししか進まない。' }, tags: r => r.hit ? [{ at: [-r.hit.at[0], r.hit.at[1] + 0.12, -0.12 - r.hit.at[2]], h: `${r.hit.v.toFixed(2)}<small>m/s</small>`, c: 'bad', from: r.hit.t }] : [],
  },
  energy: {
    name: '残ったエネルギー', desc: '止めただけでは消えない力が残ります。順に止めて、安全に作業します。', terms: [10], live: () => new S.Energy(), cam: () => 'energy',
    act: [['stop', '停止ボタン'], ['pin', '落下防止ピン'], ['pw', '電源を切る・入れる'], ['air', '元栓を閉める・開ける'], ['lk', '錠と札をかける'], ['ex', 'エアを抜く'], ['try', '起動ボタンを押してみる'], ['work', '作業する']], end: m => m.acc || m.done,
  },
  circuit: {
    name: '2つの回路', desc: '接点がくっつく故障を起こして、非常停止が効くかを確かめます。', terms: [9, 11], live: p => new S.Circuit(p.arch), cam: () => 'circuit', def: { arch: 'one' },
    ctl: [{ k: 'arch', t: 'seg', n: '回路', o: [['one', '接点1つ'], ['two', '接点2つ'], ['mon', '2つ＋見張り']] }], act: [['go', '起動'], ['es', '非常停止'], ['w1', 'K1をくっつける'], ['w2', 'K2をくっつける'], ['fix', '接点を新品に替える']], hide: (a, p) => a === 'w2' && p.arch === 'one',
  },
};
/* 1台の体感機を動かす。o：{p 初期値, ctl えらべる項目の名前（なければ全部、[]なら見るだけ）, auto, slow, multi, on(rec,p), btn} */
class Bench {
  constructor(app, id, o) {
    o = o || {}; this.app = app; this.id = id; this.d = L[id]; this.o = o; this.st = app.w.st[id]; this.p = Object.assign({}, this.d.def, o.p); this.root = el('<div class="bench"></div>'); const d = this.d; this.m = null;
    if (d.live) { this.m = d.live(this.p); this.st.apply(this.p); this.liveUI(); }
    else { const list = d.ctl.filter(c => o.ctl ? o.ctl.includes(c.id || c.k) : !c.x); if (list.length) { this.c = controls(list, this.p, k => { this.idle(); if (k === 'sc') this.app.w.go(d.cam(this.p)); o.change && o.change(this.p); }); this.root.append(this.c); const b = this.go = el(`<button type="button" class="btn run">${icon('play')}<span>${esc(o.btn || '試す')}</span></button>`); b.onclick = () => { G.SND.wake(); this.run(); }; if (o.foot) o.foot(b); else this.root.append(b); } this.out = el('<div class="out" aria-live="polite"></div>'); this.root.append(this.out); this.idle(); }
  }
  view(instant) { this.app.w.go(this.o.cam || this.d.cam(this.p), instant); }
  /* 設定を変えたら、動かす前の姿に戻す */
  idle() { const a = this.app.pl; if (a.rec) a.stop(); this.out && (this.out.textContent = ''); const p = Object.assign({ ovl: this.o.ovl }, this.p); this.st.apply(p); if (this.id === 'cell') { const r = S.cellRun(this.p, 0.6, true); this.st.frame(r.F[0]); } else if (this.id === 'ai') this.st.frame(S.ai(this.p).F[0]); this.st.mark && this.st.mark(null); this.tags(null); this.app.w.need = true; }
  tags(r) { const t = this.d.tags ? (r || this.id === 'curtain' || this.id === 'gap' ? this.d.tags(r || {}, this.p) : []) : []; this.tg = t; Tags.set(this.st, t.filter(q => !q.from)); this.late = t.filter(q => q.from); }
  run() {
    const list = this.o.multi ? this.o.multi.map(q => Object.assign({}, this.p, q)) : [this.p]; let p = list[0], r = null, fail = null; const all = list.map(q => [q, this.d.run(q)]); fail = all.find(q => !this.d.res(q[1], q[0]).ok); [p, r] = fail || all[all.length - 1]; this.all = all;
    this.st.apply(Object.assign({ ovl: this.o.ovl }, p)); const v = this.o.cam || this.d.cam(p); if (this.app.w.view !== v || this.app.w.free) this.app.w.go(v); this.out.textContent = ''; this.tags(r); const ch = this.d.chart && !this.o.nochart ? this.d.chart(p, r) : null; if (ch) this.out.append(ch);
    const q = this.d.res(r, p), end = () => { if (this.shown) return; this.shown = 1; const n = this.o.multi ? (fail ? `${all.indexOf(fail) + 1}つ目の場面で失敗。` : `${all.length}つの場面、すべてで当たらなかった。`) : ''; if (!this.o.quiet) { const e = el(`<div class="res ${q.ok ? 'ok' : 'ng'}"><b>${esc(this.o.multi && !fail ? 'すべて合格' : q.h)}</b><p>${rich(n + (this.o.multi && !fail ? '' : q.b))}</p></div>`); this.out.append(e); if (this.o.reveal) this.o.reveal(this.out); } this.o.on && this.o.on(r, p, !fail, all); };
    this.shown = 0; this.app.pl.load(this.st, r, Object.assign({}, this.d.play, { slow: this.o.slow, tick: (t, f) => { ch && ch.tick(t, f); if (this.late.length && this.late[0].from <= t) { Tags.set(this.st, this.tg.filter(x => !x.from || x.from <= t)); this.late = this.late.filter(x => x.from > t); } }, end })); this.r = r; if (this.o.reveal) this.o.reveal(this.out);
  }
  liveUI() {
    const d = this.d, o = this.o, list = (d.ctl || []).filter(c => !o.ctl || o.ctl.includes(c.k)); if (list.length) this.root.append(controls(list, this.p, () => { this.m.reset(this.p.arch); this.st.apply(this.p); this.log.textContent = ''; this.acts(); o.change && o.change(this.p, this.m); }));
    this.ab = el('<div class="acts"></div>'); this.log = el('<div class="log" aria-live="polite"></div>'); this.root.append(this.ab, this.log); this.acts();
  }
  acts() { const d = this.d, o = this.o; this.ab.textContent = ''; d.act.filter(([a]) => !(d.hide && d.hide(a, this.p)) && !(o.noact && o.noact.includes(a))).forEach(([a, n]) => { const b = el(`<button type="button" class="act a-${a}">${esc(n)}</button>`); b.onclick = () => this.act(a); this.ab.append(b); }); const r = el(`<button type="button" class="act a-reset">${icon('again')}<span>はじめから</span></button>`); r.onclick = () => { this.m.reset(this.p.arch); this.st.apply(this.p); this.log.textContent = ''; G.SND.tap(); this.ab.classList.remove('end'); o.reset && o.reset(this.m); }; this.ab.append(r); }
  act(a) {
    G.SND.wake(); const m = this.m, n = m.log.length, s = m.act(a); if (!s) return; const e = m.log[m.log.length - 1], k = G.UI.KIND[e.k]; G.SND[e.k === 'harm' ? 'hit' : e.k === 'safe' ? 'good' : a === 'ex' ? 'air' : 'relay'](); const q = el(`<p class="${k[1]}">${k[0] ? `<em class="${k[1]}">${k[0] === '危険事象' ? '注意' : k[0]}</em>` : ''}<span>${esc(e.s)}</span></p>`); this.log.prepend(q); while (this.log.children.length > 4) this.log.lastChild.remove(); if (this.d.end && this.d.end(m)) this.ab.classList.add('end'); this.app.w.need = true; this.o.on && this.o.on(m, this.p, a, e); const c = this.log.closest('.scroll'); if (c && this.log.getBoundingClientRect().top > c.getBoundingClientRect().bottom - 60) this.log.scrollIntoView({ block: 'nearest', behavior: G.calm() ? 'auto' : 'smooth' });
  }
  touch(a) { if (this.m && this.d.act.some(q => q[0] === a) && !(this.d.hide && this.d.hide(a, this.p)) && !(this.o.noact && this.o.noact.includes(a))) { this.act(a); return true; } return false; }
  tick(dt) { if (this.m) { this.m.step(dt); if (this.st.sync(this.m, dt)) this.app.w.need = true; if (this.id === 'circuit') G.SND.run(this.m.sp * 0.5); } }
  close() { this.app.pl.stop(); Tags.set(null, []); G.SND.run(0); }
}
G.LABS = L; G.Bench = Bench;
})(window);
