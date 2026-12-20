/* Git実験室の本体：開発室の設備ごとの画面、記録、起動。画面の枠は ../compj/shell.js */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc, rich, icon } = X, Z = G.PUZ, T = G.TERMS, S = G.makeStore('gitlab1', () => ({ own: null })), APP = G.APP = { floor: null, store: S };
const NAME = { board: '学習モード', bench: '作業台', hub: 'GitHub', review: 'レビュー台', ci: '自動検査', show: '公開ステージ', cab: '.gitの中', give: '受け渡し台', pc: 'パソコン', shelf: '資料棚' };
const snd = () => G.SND, open = APP.open = m => X.go('play', { m }), term = n => ['book', `Term ${n}　${T[n - 1].title}`, T[n - 1].sub, () => X.go('term', { n })];
const order = T.flatMap(t => t.m), next = () => order.find(m => !X.mOk(m));

/* 本文の `…` を、コマンドの形にする。図の中は、図が自分で描く */
const code = APP.code = r => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) { const n = w.currentNode; if (/`[^`]+`/.test(n.nodeValue) && !n.parentElement.closest('.fig,code')) L.push(n); } L.forEach(n => { const f = document.createDocumentFragment(); n.nodeValue.split(/`([^`]+)`/).forEach((t, i) => { if (!t) return; if (i % 2) { const c = document.createElement('code'); if (/-/.test(t)) t.split(/( )/).forEach(x => { if (x === ' ') { c.append(' '); return; } const s = document.createElement('span'); s.className = 'nb'; s.textContent = x; c.append(s); }); else c.textContent = t; if (t.length > 24) c.className = 'lw'; f.append(c); } else f.append(t); }); n.replaceWith(f); }); return r; };
const term0 = V.term; V.term = p => { const v = term0(p), off = v.off, mo = new MutationObserver(() => { mo.disconnect(); code(v.sc); mo.observe(v.sc, { childList: true, subtree: true }); }); code(v.sc); mo.observe(v.sc, { childList: true, subtree: true }); v.off = () => { mo.disconnect(); if (off) off(); }; return v; };

const tasks = (list, v) => { const b = el(`<div class="mis">${list.map((m, i) => `<button type="button" data-i="${i}"><span><b>${esc(m.id)}　${esc(m.title)}</b><small>${esc(m.task.replace(/\*\*|`/g, ''))}</small></span>${X.mOk(m) ? '<span class="stamp">合格</span>' : `<span class="go1">${icon('play')}</span>`}</button>`).join('')}</div>`); $$('button', b).forEach(q => { q.onclick = () => { snd().wake(); snd().click(); open(list[+q.dataset.i]); }; }); v.sc.append(b); };
const of = re => order.filter(m => re.test(m.id));

/* ================= 設備ごとの画面 ================= */
const ST = {
  hub: ['上の棚が、GitHubです。チームのみんなが、ここを通して作業を分け合います。手もとの棚とは、右の管でつながっています。**自動ではそろわない**ので、送る（push）、もらう（pull）を自分でします。', /^(9|10)-/, [9, 10, 11]],
  review: ['`main` に入れる前に、ほかの人に変更を読んでもらう所です。**どこを、なぜ、どうするか**をそろえて伝えます。', /^(11|12)-/, [11, 12]],
  ci: ['GitHubに送られたロボットを、1台ずつ自動で調べます。設定の値がまちがっていると、赤いランプがついて、外へ出されます。**人が忘れても、機械が毎回調べます**。', /^13-/, [13]],
  show: ['いま、世の中に出ている姿です。公開した姿には、動かない札（**タグ**）を付けておきます。だから、いつでも同じ姿を取り出せます。', /^15-/, [15]],
  give: ['GitHubを共有できない相手とは、ファイルで渡し合います。**歴史ごとの箱**、**ファイルだけのzip**、**直し1つの手紙**。どれにするかは、相手で決まります。', /^(22|23|24)-/, [22, 23, 24], 'give']
};
V.st = p => {
  const id = p.id; if (id === 'bench') return bench(); if (id === 'cab') return cab(); const [t, re, L, how] = ST[id], v = X.page(0.5, id), b = v.sc; b.innerHTML = X.head(NAME[id]) + `<p class="lead0">${rich(t)}</p>${how ? '<div class="fig"></div>' : ''}<h3>ここにつながる実習</h3>`; if (how) G.FIG.how($('.fig', b), how); tasks(of(re), v); b.append(el('<h3>くわしく学ぶ</h3>'), X.menu(L.map(term))); code(b); return v;
};
/* 作業台：実習の記録 */
const cut = s => esc(s).replace(/、|を(?=.)|から(?=.)|に(?=[^、])/g, '$&<wbr>').replace(/(?<![<\w])[A-Za-z][\w.]*(?!>)/g, '<span class="nb">$&</span>');
function bench() {
  const v = X.page(0.56, 'bench'), b = v.sc, n = order.filter(X.mOk).length, mn = order.filter(m => (S.d.ms[m.id] || {}).min).length, nx = next(); b.innerHTML = X.head(NAME.bench); b.append(el(`<p class="lead0">${order.length}問のうち、${n}問に合格しました。${mn ? `${mn}問は、いちばん少ない手数でできています。` : ''}押すと開きます。</p>`)); if (nx) { const g = el(`<button type="button" class="labgo">${icon('play')}<span>次の実習　${esc(nx.id)} ${esc(nx.title)}</span></button>`); g.onclick = () => { snd().wake(); snd().click(); open(nx); }; b.append(g); }
  const o = el('<div class="slips"></div>'); T.forEach(t => { const r = el(`<div><small>${t.n}</small></div>`); t.m.forEach(m => { const q = el(`<button type="button" class="${X.mOk(m) ? 'ok' : ''} ${m === nx ? 'nx' : ''}" aria-label="${esc(m.id)} ${esc(m.title)}${X.mOk(m) ? ' 合格' : ''}"><b>${cut(m.title)}</b>${X.mOk(m) ? `<span><i>合格</i>${(S.d.ms[m.id] || {}).min ? '<em>最少</em>' : ''}</span>` : ''}</button>`); q.onclick = () => { snd().wake(); snd().click(); open(m); }; r.append(q); }); o.append(r); }); b.append(o);
  const z = el('<button type="button" class="btn sm" style="margin-top:14px">記録を消してはじめから</button>'); z.onclick = () => { snd().click(); X.modal('<h2>記録を消しますか</h2><p>合格のはんこ、途中の実習、テストの結果が消えます。「自由練習」の続きは残ります。</p><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn stop" id="ok">消す</button></div>', q => { $('#ok', q).onclick = () => { S.d.terms = {}; S.d.ms = {}; S.save(); X.boardDraw(); X.home(); X.toast('記録を消しました'); }; }); }; if (Object.keys(S.d.ms).length + Object.keys(S.d.terms).length) b.append(z); return v;
}
/* .gitの中：自由練習のリポジトリか、見本を、名札からたどる */
function cab() {
  const v = X.page(0.6, 'cab'), b = v.sc; let W = null; try { const o = S.d.own; W = o && o.W ? JSON.parse(o.W) : null; } catch (e) {} if (W && !(W.me.on && G.SH.head(W.me))) W = null; b.innerHTML = X.head(NAME.cab) + `<p class="lead0">リポジトリの中身は、<code>.git</code> というフォルダに入っています。どれも、中身から計算した名前でしまわれます。${W ? 'いまは、「自由練習」のリポジトリを見ています。' : '見本のリポジトリを、たどってみましょう。'}</p><div class="fig"></div><h3>ここにつながる実習</h3>`; G.FIG.objs($('.fig', b), W ? { W } : {}); tasks(of(/^20-/), v); b.append(el('<h3>くわしく学ぶ</h3>'), X.menu([term(20)])); return v;
}

/* ================= 3Dのホワイトボード：タームの一覧と、合格のはんこ ================= */
X.boardDraw = () => {
  const lab = X.lab; if (!lab) return; const s = lab.st.board.scr, g = s.g, F = '"Kosugi Maru","Hiragino Maru Gothic ProN",sans-serif', ok = t => (S.d.terms[t.n] || {}).pass, NM = ['入門', '基礎', '実践', '応用', '発展'], PX = 193; g.fillStyle = '#fafbf7'; g.fillRect(0, 0, 1024, 576); g.textBaseline = 'middle'; g.fillStyle = '#1d4fa8'; g.font = '52px ' + F; g.textAlign = 'left'; g.fillText('学習モード', 34, 52); g.fillStyle = '#34423b'; g.font = '26px ' + F; g.textAlign = 'right'; g.fillText(`合格 ${T.filter(ok).length} ／ ${T.length}`, 990, 58); g.strokeStyle = '#1d4fa8'; g.lineWidth = 4; g.beginPath(); g.moveTo(34, 90); g.lineTo(990, 90); g.stroke();
  NM.forEach((n, i) => { const x = 34 + i * PX; g.fillStyle = '#1c6650'; g.font = '25px ' + F; g.textAlign = 'left'; g.fillText(n, x, 122); g.fillStyle = '#d9dcd2'; g.fillRect(x + 60, 121, PX - 76, 2); });
  T.forEach((t, i) => { const x = 34 + Math.floor(i / 5) * PX, y = 178 + (i % 5) * 84; g.textAlign = 'left'; g.fillStyle = '#c5281f'; g.font = '34px ' + F; g.fillText(t.n, x, y); g.fillStyle = '#17231e'; let fs = 25; g.font = fs + 'px ' + F; while (g.measureText(t.bt).width > PX - 62 && fs > 14) g.font = --fs + 'px ' + F; g.fillText(t.bt, x + 45, y); if (ok(t)) { g.save(); g.translate(x + PX - 42, y - 4); g.rotate(-0.18); g.strokeStyle = g.fillStyle = '#d7332a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.stroke(); g.font = '22px ' + F; g.textAlign = 'center'; g.fillText('合格', 0, 1); g.restore(); } }); s.tex.needsUpdate = true; lab.need = true;
};

/* ================= 起動 ================= */
if (document.fonts && document.fonts.load) ['700 20px "Lab Mono"', '400 20px "Lab Mono"'].forEach(f => document.fonts.load(f).catch(() => {}));
X.start({
  name: 'Git実験室', place: '開発室', store: S, terms: T, stages: [['入門', '自分のパソコンの中で、記録を残す'], ['基礎', '枝分かれして作り、GitHubとつなぐ'], ['実践', 'チームで作る。見てもらい、調べて、公開する'], ['応用', '歴史を整え、困った場面から抜け出す'], ['発展', '必要なときに。社外と、ファイルで渡し合う']],
  learn: '「読む」でしくみをつかみ、「実習」でコマンドを動かし、「テスト」で確かめます。', taskLead: '3Dの作業台で、本物のGitコマンドを動かします。候補をタップするだけで、打てます。', taskIcon: icon('play'), openTask: open,
  dock: [icon('play'), '実習', () => X.go('st', { id: 'bench' })], pins: NAME, enter: id => (id === 'pc' ? X.go('free') : X.go('st', { id })), onHome: () => APP.floor && APP.floor.home(),
  world: cv => { const F = APP.floor = new G.Floor(cv); return F.w; }, fig: G.FIG, lab: id => { if (id === 'free') return X.go('free'); if (NAME[id]) return X.go('st', { id }); open(Z.by(id)); },
  tick: (dt, on) => { const F = APP.floor; if (!F || X.covered || X.cur.name === 'play' || X.cur.name === 'free') return; if (F.mode !== 'home') F.home(); F.tick(dt / 1000, on); }, runT: ['開発室を動かしました', '開発室を止めました']
});
})(window);
