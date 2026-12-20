/* 自由練習：課題なしで、好きなように動かす。チームの人にも、ボタンで動いてもらえる。続きは、端末に残る */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc, icon, clamp } = X, S = G.SH, SC = G.SCENE, HB = G.HUB, RO = G.ROBO, { START: B, LINK } = SC, { H } = S, snd = () => G.SND, MAXC = 11;
const WF = 'w .github/workflows/test.yml name: 点検\\non: [push, pull_request]\\njobs:\\n  test:\\n    runs-on: ubuntu-latest\\n    steps:\\n      - uses: actions/checkout@v6\\n      - run: sh test.sh', CI = ['w test.sh # 設定の値が正しいかを、1つずつ調べる', WF, 'git add .', 'git commit -m "自動検査を付けた"'];
/* はじめの姿 [見出し, 説明, 組み立て] */
const BASE = [
  ['ロボットが1台', 'コミットが4つ。枝は main だけ', B.全部], ['git init から', 'まだGitを使っていないフォルダ', [...RO.FILES.map(f => SC.F(f))]],
  ['GitHubとつながったチーム', '自動検査つき。あきさん、けんさんと作る', [...B.全部, ...CI, ...LINK]], ['ぶつかる枝が2本', 'コンフリクトを、何度でも練習できる', [...B.部品, 'git switch -c yellow', 'e からだ=黄 あたま=ぼうし', 'git commit -am "黄色のぼうし"', 'git switch main', 'git switch -c green', 'e からだ=緑 手=ハサミ', 'git commit -am "緑のハサミ"', 'git switch main', 'e からだ=赤', 'git commit -am "赤にした"']],
  ['細かいコミットがいっぱい', 'まとめたり、並べかえたりの練習に', [...B.部品, 'git switch -c feature', 'e あたま=ぼうし', 'git commit -am "ぼうし"', 'e 目=ほし', 'git commit -am "目をためす"', 'e あたま=リボン', 'git commit -am "やっぱりリボン"', 'e 目=ハート', 'git commit -am "目をハートにした"', 'e ランプ=赤', 'git commit -am "ランプを赤にした"']],
  ['社外と、ファイルで渡し合う', 'みどり製作所とは、GitHubを使わない', [...B.部品, 'git tag -a v1.0.0 -m "はじめての公開"', 'you みどり製作所', 'git bundle create ../robo.bundle --all', 'give! robo.bundle', '@ git clone robo.bundle', W => { W.me.out = {}; W.you.out = {}; W.sent = []; }, 'e からだ=橙', 'git commit -am "body: だいだい色にした"']]
];
/* 候補に出すコマンド：いまの状態で使いそうな物を、前に出す */
const ALL = ['status', 'add', 'commit', 'switch', 'log', 'diff', 'merge', 'push', 'pull', 'fetch', 'branch', 'restore', 'stash', 'reset', 'revert', 'rebase', 'cherry-pick', 'tag', 'reflog', 'remote', 'show', 'rm', 'bisect', 'blame', 'cat-file', 'worktree', 'bundle', 'archive', 'format-patch', 'am', 'filter-repo'];
function order(W) {
  const R = W.me, q = R.st; if (!R.on) return (W.hub || W.you) && !Object.keys(R.wt).length ? ['clone', 'init'] : ['init', 'status']; const s = S.state(R), L = []; if (s.U.length) L.push('add', 'status', 'diff'); if (q) L.push(...({ merge: ['commit', 'merge'], pick: ['cherry-pick'], revert: ['revert'], rebase: ['rebase'], bisect: ['bisect'], am: ['am'] }[q.op] || [])); if (s.un.length || s.nw.length) L.push('add', 'status', 'diff', 'restore'); if (s.st.length) L.push('commit', 'restore'); if (R.stash.length) L.push('stash'); if (W.hub && !R.rem.origin) L.push('remote'); const K = W.you ? S.parcels(W, R).map(x => x.k) : []; if (W.you) L.push(...(K.includes('mail') ? ['am'] : []), ...(K.includes('box') ? ['fetch', 'pull'] : []), 'bundle', 'format-patch', 'archive'); return S.uniq([...L, ...ALL]);
}
const pick = L => L[Math.floor(Math.random() * L.length)];
/* チームの人がしそうな変更を1つ決める。avoid：同じ値にしない */
function idea(files, keys) { const a = RO.look(files), k = pick(keys || ['からだ', 'ランプ', '目', '口', 'あたま', '手', '足', '動き']), q = RO.SPEC[k], v = pick(q.v.filter(x => x !== a[q.k] && !(k === 'あたま' && x === 'なし'))); return { k, v, e: SC.edits(`${k}=${v}`), m: G.CLI.SAY[k](v) }; }
V.free = p => {
  const st = X.S, view = $('#view'), load = () => { try { const o = st.d.own; return o && o.W ? JSON.parse(o.W) : null; } catch (e) { return null; } }; let W = load(), first = !W; if (!W) W = SC.build(BASE[0][2]); const cm = { n: 99, get cmd() { return order(w ? w.W : W); } }; let w = null;
  view.innerHTML = `<div class="lhead"><h2 class="one">自由練習</h2><button type="button" class="ic" data-a="menu" aria-label="はじめの姿を選ぶ">${icon('loop')}</button><button type="button" class="ic" data-a="undo" aria-label="元に戻す">${icon('undo')}</button></div><div class="box"><div class="pt"><div class="seg sg3"><button type="button" data-t="term">端末</button><button type="button" data-t="file">ファイル</button><button type="button" data-t="web">GitHub</button><button type="button" data-t="team">チーム</button></div></div><div class="pane"></div></div><div class="cw1"></div>`; const p2 = G.APP.floor ? null : el('<div class="p2"></div>'); if (p2) $('.box', view).prepend(p2);
  const act = q => $(`[data-a="${q}"]`, view), pane = $('.pane', view), tabs = $$('.sg3 button', view), cw = $('.cw1', view), cur1 = { cam: 'bench/play', h: 0.48, min: 0.3 }; let tab = 'term', lv = innerHeight > 740 ? 2 : 0, wd = X.wide, HW = 0, dead = false;
  const save = () => { st.d.own = { W: JSON.stringify(w.W) }; st.save(); act('undo').disabled = !w.U.length; };
  w = new G.PLAY.Work({ W, cm, free: 1, web: ['code', 'pr', 'review', 'issue', 'act', 'rule', 'release'], dim: { maxc: MAXC, wmin: 1.5 }, pic: p2, tab: t => go(t, 1), done: save, back: save, redraw: s => draw(s) }); cw.append(w.cli.el);
  const LV = { term: 2, file: 2, web: 3, team: 2 };
  function fit() { const Hh = innerHeight, q = s => { const e = $(s, view); return e ? e.offsetHeight : 0; }, big = (tab === 'web' || tab === 'team') && lv; view.classList.toggle('noc', !!big && !X.wide); view.classList.toggle('low', !lv && !X.wide); const lo = 20 + q('.lhead') + q('.pt') + (big ? 0 : q('.cw1')), add = X.wide ? 0 : [0, 112, 214, 400][lv]; cur1.min = clamp(lo / Hh, 0.2, 0.6); cur1.h = clamp((lo + add) / Hh, 0.24, tab === 'web' && lv ? 0.72 : 0.62); if (X.cur === cur1) X.ratio(cur1.h); }
  function near() { const on = tab === 'web' && lv && !X.wide && !!w.W.hub ? 'hub' : ''; if (w.B && (w.B.only || '') !== on) { w.B.only = on; w.ov.sync(w.W); w.ov.snap = 1; X.lab.refit(X.lab.inset, 1); } }
  function go(t, auto) { const same = t === tab && lv; tab = t; lv = same && !auto && !X.wide ? 0 : LV[t]; near(); fit(); draw(); }
  tabs.forEach(b => { b.onclick = () => { snd().click(); go(b.dataset.t); }; });
  function draw(soft) {
    tabs.forEach(b => { const on = !!(lv || X.wide) && b.dataset.t === tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); act('undo').disabled = !w.U.length; if (soft && tab === 'file') return; const y = pane.dataset.t === tab ? pane.scrollTop : 0; pane.textContent = ''; pane.className = 'pane p-' + tab; pane.dataset.t = tab;
    if (tab === 'term') { if (!w.log.length) pane.append(el('<p class="gp">好きなコマンドを、打ってみましょう。困ったら <code>git status</code> です。右上の矢印で、何度でも元に戻せます。</p>')); w.log.slice(-14).forEach(r => pane.append(G.CLI.block(r))); const z = pane.lastElementChild; if (z) pane.scrollTop = z.offsetTop - pane.offsetTop - 4; }
    if (tab === 'file') { w.files.draw(pane); pane.scrollTop = y; } if (tab === 'web') { if (w.W.hub) { pane.append(w.web.e); w.web.draw(); pane.scrollTop = y; } else nohub(); } if (tab === 'team') { team(); pane.scrollTop = y; }
  }
  const mk = () => { const b = el('<button type="button" class="btn" style="margin-top:6px">GitHubに、空のリポジトリを作る</button>'); b.onclick = () => { snd().relay(); w.other(W => { W.hub = HB.make(); }, 'GitHubに、空のリポジトリができました。`git remote add origin` で、接続先を教えます'); go('term', 1); }; return b; };
  const mate = () => { const b = el('<button type="button" class="btn" style="margin-top:6px">社外の相手（みどり製作所）を呼ぶ</button>'); b.onclick = () => { snd().relay(); w.other(W => { SC.step(W, 'you みどり製作所'); }, '**みどり製作所**のPCが、つながりました。GitHubは使わずに、ファイルで渡し合います'); go('team', 1); }; return b; };
  function nohub() { if (w.W.you) { pane.append(el('<p class="gp">この場面では、GitHubは使いません。みどり製作所とは、ファイルで渡し合います。</p>')); return; } pane.append(el('<p class="gp">まだ、GitHubとつながっていません。</p>'), mk()); if (tab === 'team') pane.append(mate()); }
  /* 社外の相手に、動いてもらう */
  function outside() {
    const W = w.W, Y = W.pc ? W.me : W.you, B1 = [], nm = S.pcName(Y), at = (f, t) => w.other(W => { const p = W.pc; if (!p) S.swap(W); try { f(W); } finally { if (!p) S.swap(W); } }, t), ready = Y.on && S.br(Y) && !Y.st && S.state(Y).clean;
    if (ready) {
      const q = idea(HB.files(Y, S.head(Y))), n = k => { let i = 1; while (S.rev(Y, 'fix-' + i)) i++; return k + i; };
      B1.push([`${nm}が、直しを箱で返す`, '`fix-1` のような枝を作り、続きだけを箱に詰めて送ってきます', () => { const b = n('fix-'), m = S.br(Y); at(W => { for (const l of [`git switch -c ${b}`, `e ${q.k}=${q.v}`, 'git add .', `git commit -m "${q.m}"`, `git bundle create ../${b}.bundle ${m}..${b}`, `give! ${b}.bundle`, `git switch ${m}`]) SC.step(W, l); }, `${nm}から、\`${b}.bundle\` が届きました。\`git fetch ../${b}.bundle ${b}:${b}\` で取り出せます`); }]);
      B1.push([`${nm}が、手紙を1つ送る`, '1つのコミットを、パッチにして送ってきます', () => { let f = ''; at(W => { for (const l of [`e ${q.k}=${q.v}`, 'git add .', `git commit -m "fix: ${q.m}"`]) SC.step(W, l); const r = S.run(W, 'git format-patch -1 -o ..'); f = S.base(r.out[0]); SC.step(W, 'give! ' + f); }, `${nm}から、手紙が届きました。\`git am\` で取り込めます`); }]);
    }
    pane.append(el(`<p class="gp">${ready ? '押すと、相手が動きます。' : `${nm}は、まだロボットを持っていません。箱に詰めて、渡してみましょう。`}机の箱をタップすると、渡せます。</p>`)); if (B1.length) { const m = X.menu(B1.map(([a, b, g]) => ['man', a, b, g])); m.classList.add('tm'); pane.append(m); G.APP.code(m); }
    const b = el(`<button type="button" class="btn sm" style="margin-top:10px">${W.pc ? '自分のPCへ戻る' : `${nm}のPCを、動かす`}</button>`); b.onclick = () => { snd().click(); w.move('pc'); go('term', 1); }; pane.append(b);
  }
  /* チームの人に、動いてもらう */
  function team() {
    const W = w.W, h = W.hub; if (W.you) return outside(); if (!h) return nohub(); const main = h.refs[H + 'main']; if (!main) { pane.append(el('<p class="gp">GitHubは、まだ空です。<code>git push -u origin main</code> で送ると、チームの人が動けるようになります。</p>')); return; }
    const f = HB.files(h, main), say = (n, t) => `${n}さんが、${t}`, B1 = [];
    B1.push(['あきさんが、main に1つ送る', '手もとは古くなります。`git pull` で、もらいます', () => { if (h.rule && (h.rule.pr || h.rule.check)) { snd().bad(); X.toast('main は守られています。あきさんも、直接は送れませんでした', 1); return; } const q = idea(f); w.other(W => HB.commit(W, W.hub, 'main', q.e, q.m, 'aki'), say('あき', `「${q.m}」を送りました`)); }]);
    B1.push(['あきさんが、同じ所を変えて送る', 'いまの机と、ぶつかる変更です', () => { if (h.rule && (h.rule.pr || h.rule.check)) { snd().bad(); X.toast('main は守られています。あきさんも、直接は送れませんでした', 1); return; } const me = RO.look(W.me.on && S.head(W.me) ? HB.files(W.me, S.head(W.me)) : W.me.wt), hb = RO.look(f), d = Object.keys(RO.SPEC).filter(k => me[RO.SPEC[k].k] !== hb[RO.SPEC[k].k]), k = d.length ? pick(d) : 'からだ', q = RO.SPEC[k], v = pick(q.v.filter(x => x !== me[q.k] && x !== hb[q.k])); w.other(W => HB.commit(W, W.hub, 'main', SC.edits(`${k}=${v}`), G.CLI.SAY[k](v), 'aki'), say('あき', `「${G.CLI.SAY[k](v)}」を送りました`)); }]);
    B1.push(['けんさんが、プルリクエストを出す', 'レビューして、マージできます', () => { const q = idea(f); let i = 1; while (h.refs[H + 'ken-' + i]) i++; const n = 'ken-' + i; w.other(W => { HB.fork(W.hub, n); HB.commit(W, W.hub, n, q.e, q.m, 'ken'); HB.open(W, W.hub, { head: n, title: q.m, by: 'けん' }); }, say('けん', `プルリクエスト「${q.m}」を出しました`)); }]);
    const mine = h.prs.filter(p => p.st === 'open' && p.by === 'わたし'); if (mine.length) B1.push(['けんさんに、レビューを頼む', `#${mine[0].n}「${mine[0].title}」を見てもらいます`, () => { const pr = mine[0], bad = RO.look(HB.files(h, h.refs[H + pr.head])).bad[0]; w.other(W => HB.review(W, W.hub, W.hub.prs.find(q => q.n === pr.n), bad ? { by: 'けん', ok: false, t: '使えない値がまざっているようです。自動検査の結果も見てください。' } : { by: 'けん', ok: true, t: 'よいと思います。' }), say('けん', bad ? '変更を求めました' : '承認しました')); }]);
    B1.push(['あきさんが、Issueを書く', 'プルリクエストの説明に、`Fixes #番号` と書いてつなげます', () => { const q = idea(f), t = `${q.k}を「${q.v}」にしてほしい`; w.other(W => HB.issue(W, W.hub, { title: t, by: 'あき' }), say('あき', `Issue「${t}」を書きました`)); }]);
    pane.append(el('<p class="gp">押すと、チームの人が動きます。</p>')); const m = X.menu(B1.map(([a, b, g]) => ['man', a, b, g])); m.classList.add('tm'); pane.append(m); G.APP.code(m);
  }
  function menu(hold) { X.modal(`<h2>${hold ? '何から始めますか' : 'はじめの姿を選ぶ'}</h2>${hold ? '' : '<p>いまの続きは、消えます。</p>'}<div class="menu">${BASE.map(([t, s], i) => `<button type="button" data-i="${i}">${icon('cube')}<span><b>${esc(t)}</b><small>${esc(s)}</small></span></button>`).join('')}</div><div class="row"><button type="button" class="btn sec" data-close>${hold ? 'このまま始める' : 'やめる'}</button></div>`, b => { $$('[data-i]', b).forEach(q => { q.onclick = () => { snd().drop(); X.modal(); st.d.own = { W: JSON.stringify(SC.build(BASE[+q.dataset.i][2])) }; st.save(); X.go('free', {}, { rep: 1 }); }; }); }); }
  act('undo').onclick = () => { if (!w.busy) w.undo(); }; act('menu').onclick = () => { snd().click(); menu(); };
  const ro = new ResizeObserver(() => { if (cw.offsetHeight !== HW && !dead) { HW = cw.offsetHeight; if (X.cur === cur1) fit(); } }); ro.observe(cw); draw();
  return Object.assign(cur1, { work: w, act: a => w.tap(a), shown: () => { fit(); draw(); if (first) menu(1); }, over: () => w.over(0.016), tick: ms => { if (X.wide !== wd) { wd = X.wide; near(); fit(); draw(); } w.tick(ms); }, off: () => { dead = true; ro.disconnect(); w.dispose(); } });
};
G.FREE = { BASE, order, idea };
})(window);
