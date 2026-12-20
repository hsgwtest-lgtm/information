/* 場面づくり：短い書き方で、リポジトリの「いまの状態」を組み立てる。実習・教材の図・ホームの実演で使う
     'git …'                         自分のコマンド（先頭に ! を付けると、失敗してもよい）
     'e からだ=赤 目=ほし'            作業フォルダの設定を変える
     'w memo.txt 中身'  'd memo.txt'  ファイルを書く・消す（中身の \n は改行）
     'hub'                           GitHubに空のリポジトリを用意する
     'aki main からだ=赤 :: メモ'     チームの人が、GitHubの枝へ直接コミットする（+hat なら、main から枝を作って）
     'fix color.txt からだ=赤'        衝突の印を消して、設定を決める（値を省くと、両方の行を残す）
     'todo git rebase -i HEAD~3 :: pick 1, fixup 2, drop 3'   並びを書きかえて、整える（数字は古いほうから）
     'web pr hat :: 題 :: 説明'  'web merge 1 squash'  'web review 1 ok :: ひとこと'  'web drop hat'
     'web rule pr check'  'web release v1.0.0'              GitHubの画面でする操作
     'pick HEAD~2'                   「どのコミット？」の答えを選ぶ
     'cd ../robo-fix'                となりの作業フォルダへ移る
     'you みどり製作所'               もう1台のPCを用意する（'you お客さん -' は、Gitを使わない人）
     'give robo.bundle'              ファイルを渡して、相手のPCへ移る（'give! …' は、渡すだけ）
     'pc'                            動かすPCを、入れかえる
     '@ git clone robo.bundle'       相手のPCで、1行だけ動かす */
(function (G) {
'use strict';
const S = G.SH, RO = G.ROBO, HB = () => G.HUB;
/* 設定を1つ書きかえる。なければ足す */
function put(t, k, v) { const L = (t || '').replace(/\n$/, '').split('\n'), i = L.findIndex(l => l.startsWith(k + ':') || l.startsWith(k + '：')); if (i >= 0) { L[i] = `${k}: ${v}`; return L.join('\n') + '\n'; } const b = (t || '').trim(); return (b ? b + '\n\n' : '') + `${k}: ${v}\n`; }
const pairs = s => s.trim().split(/\s+/).filter(Boolean).map(q => q.split('=')), nl = s => s.replace(/\\n/g, '\n') + (s && !/\\n$/.test(s) ? '\n' : '');
/* 'からだ=赤 README.md=…' → { color.txt: 関数, … }（HUB.commit 用） */
function edits(s) { const o = {}; for (const [k, v] of pairs(s)) { const q = RO.SPEC[k]; if (q) { const f = q.f, p = o[f]; o[f] = t => put(p ? p(t) : t, k, v); } else if (v === '-') o[k] = null; else if (v[0] === '+') { const p = o[k]; o[k] = t => (p ? p(t) : t) + nl(v.slice(1).replace(/_/g, ' ')); } else o[k] = nl(v.replace(/_/g, ' ')); } return o; }
function edit(R, s) { const E = edits(s); for (const f in E) { const v = typeof E[f] === 'function' ? E[f](R.wt[f] || '') : E[f]; if (v == null) delete R.wt[f]; else R.wt[f] = v; } }
/* 衝突の印を消して、決めた値にする。値を省くと、両方の行を残す */
function solve(t, set) { const P = G.GIT.parts(t); if (!P) return t; const L = []; for (const p of P) { if (p.k === '=') { L.push(...p.l); continue; } if (set) { const ks = [...new Set([...p.a, ...p.b].map(l => (/^([^:：]+)[:：]/.exec(l) || [])[1]).filter(Boolean))]; L.push(...(ks.length ? ks.flatMap((k, i) => (i ? ['', `${k}: ${set[k] != null ? set[k] : ((p.a.find(l => l.startsWith(k + ':')) || '').split(': ')[1])}`] : [`${k}: ${set[k] != null ? set[k] : ((p.a.find(l => l.startsWith(k + ':')) || '').split(': ')[1])}`])) : p.a)); } else L.push(...p.a, ...p.b.filter(l => !p.a.includes(l))); } return L.join('\n') + '\n'; }
function step(W, l) {
  if (typeof l === 'function') return l(W); const m = /^(\S+)\s*(.*)$/s.exec(l), c = m[1], a = m[2]; if (c === 'git' || c === '!git' || c === 'cd') { const r = S.run(W, l.replace(/^!/, '')); if (!r.ok && c !== '!git') throw new Error(`${l} → ${r.out.join(' / ')}`); return r; }
  if (c === 'e') return edit(W.me, a); if (c === 'w') { const q = /^(\S+) ?(.*)$/s.exec(a); W.me.wt[q[1]] = nl(q[2]); return; } if (c === 'd') { delete W.me.wt[a]; return; } if (c === 'hub') { W.hub = HB().make(); return; }
  if (c === 'fix') { const q = /^(\S+)\s*(.*)$/.exec(a); W.me.wt[q[1]] = solve(W.me.wt[q[1]], q[2] ? Object.fromEntries(pairs(q[2])) : null); return; }
  if (c === 'todo') { const [cm, t] = a.split(/\s*::\s*/), L = t.split(',').map(x => x.trim().split(' ')), r0 = S.run(S.clone(W), cm); if (r0.need !== 'todo') throw new Error(`${l} → ${r0.out.join(' / ')}`); const r = S.run(W, cm, { todo: L.map(([x, i]) => ({ a: x, h: r0.todo[+i - 1].h })) }); if (!r.ok) throw new Error(`${l} → ${r.out.join(' / ')}`); return r; }
  if (c === 'you') { const [n, q] = a.split(' '); W.you = S.repo({ nm: n, plain: q === '-' ? 1 : 0, cfg: { 'user.name': n.replace(/製作所|電機|さん$/g, ''), 'user.email': 'dev@example.co.jp' } }); return; } if (c === 'give' || c === 'give!') { const r = S.give(W, a, c === 'give!' || (W.you && W.you.plain) || W.stay); if (!r.ok) throw new Error(`${l} → ${r.ja}`); return r; }
  if (c === 'pc') { S.swap(W); return { ok: true, name: 'pc', kind: 'act', out: [], ja: W.pc ? `**${S.pcName(W.me)}のPC**へ移りました` : '**自分のPC**へ戻りました' }; } if (c === '@') { S.swap(W); try { return step(W, a); } finally { S.swap(W); } }
  if (c === 'web') return web(W, a); if (c === 'pick') { const h = S.rev(W.me, a); W.c = Object.assign(W.c || {}, { ans: h }); return { ok: true, name: 'pick', kind: 'act', out: [], ja: '' }; }
  if (c === 'aki' || c === 'ken') { const [h, msg] = a.split(/\s*::\s*/), q = /^(\+?)(\S+)\s*(.*)$/.exec(h); if (q[1]) HB().fork(W.hub, q[2]); return HB().commit(W, W.hub, q[2], edits(q[3]), msg, c); } throw new Error('わからない行：' + l);
}
/* GitHubの画面での操作。→ コマンドと同じ形の結果 */
function web(W, a) { const P = a.split(/\s*::\s*/), q = P[0].split(/\s+/), h = W.hub, B = HB(), pr = h.prs.find(p => p.n === +q[1]); let r, ja = ''; if (q[0] === 'pr') { r = B.open(W, h, { head: q[1], title: P[1] || q[1], body: P[2] || '', by: 'わたし' }); ja = `プルリクエスト #${r.n} を作りました`; } else if (q[0] === 'merge') { r = B.merge(W, h, pr, q[2] || 'merge', 'me'); ja = `#${pr.n} を main にマージしました`; } else if (q[0] === 'review') { B.review(W, h, pr, { by: 'わたし', ok: q[2] === 'ok', t: P[1] || '' }); ja = q[2] === 'ok' ? `#${pr.n} を承認しました` : `#${pr.n} に、変更を求めました`; } else if (q[0] === 'drop') { B.drop(h, q[1]); ja = `GitHubの「${q[1]}」の枝を消しました`; } else if (q[0] === 'rule') { h.rule = q.length > 1 ? { pr: q.includes('pr'), check: q.includes('check'), n: q.includes('review') ? 1 : 0 } : null; ja = h.rule ? 'main を守る設定にしました' : 'main を守る設定を外しました'; } else if (q[0] === 'release') { r = B.release(W, h, q[1], P[1]); ja = `リリース ${q[1]} を作りました`; } else if (q[0] === 'close') { pr.st = 'closed'; ja = `#${pr.n} を、マージせずに閉じました`; } else throw new Error('わからない操作：' + a); if (r && r.err) return { ok: false, name: 'web', kind: 'act', out: [], ja: r.err }; return { ok: true, name: 'web', web: q[0], kind: 'act', out: [], ja }; }
/* 並べた順に動かして、世界を作る */
function build(L, o) { const W = S.world(o); for (const l of L) step(W, l); return W; }
/* はじめによく使う場面。ロボットは、からだ→顔→部品→動きの順にできていく */
const D = RO.DEF, F = (f, o) => `w ${f} ` + RO.file(f, Object.assign({}, D, o)).replace(/\n$/, '').replace(/\n/g, '\\n');
const START = { 空: [], 体: ['git init', F('color.txt'), 'git add .', 'git commit -m "からだを作った"'] };
START.顔 = [...START.体, F('face.txt'), 'git add .', 'git commit -m "顔をつけた"']; START.部品 = [...START.顔, F('parts.txt'), 'git add .', 'git commit -m "手足をつけた"']; START.全部 = [...START.部品, F('move.txt'), 'git add .', 'git commit -m "動きをつけた"'];
/* 1つのコミットで、ひととおりそろっている場面 */
START.ひとつ = ['git init', ...RO.FILES.map(f => F(f)), 'git add .', 'git commit -m "あいさつロボ"'];
const LINK = ['hub', `git remote add origin ${'https://github.com/robo-team/robo.git'}`, 'git push -u origin main'];
/* 'git clone ~/robo robo-out' をした直後のフォルダにする（渡すための写し） */
const copied = W => { const R = W.me, h = S.head(R); Object.assign(R, { dir: '~/robo-out', rem: { origin: '~/robo' }, up: { main: 'origin/main' }, hh: 1, log: { HEAD: [{ a: null, b: h, m: 'clone: from ~/robo', t: W.now }] }, orig: null }); R.refs[S.RM + 'origin/main'] = h; };
G.SCENE = { web, put, edits, edit, solve, step, build, copied, START, F, LINK, nl };
})(typeof window === 'undefined' ? globalThis : window);
