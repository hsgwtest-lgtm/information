/* GitHubの側：プルリクエスト、レビュー、Issue、自動検査（Actions）、枝の保護、リリース、公開。
   hub は「枝とタグとコミットだけを持つリポジトリ」に、チームの記録を足したもの */
(function (G) {
'use strict';
const Z = G.GIT, S = G.SH, RO = G.ROBO, { H, TG } = S, { treeOf, text, isAnc, walk, mergeTrees, baseTree, blob, tree } = Z; const URL0 = 'https://github.com/robo-team/robo.git';
const WHO = { me: { n: 'わたし', e: 'me@example.com' }, aki: { n: 'あき', e: 'aki@example.com' }, ken: { n: 'けん', e: 'ken@example.com' }, gh: { n: 'GitHub', e: 'noreply@github.com' } }, at = (W, w) => Object.assign({}, WHO[w] || w, { t: W.now, z: W.z });
const make = o => S.repo(Object.assign({ on: 1, url: URL0, name: 'robo-team/robo', prs: [], issues: [], runs: [], rel: [], rule: null, pages: null, no: 0 }, o));
const files = (R, h) => { const t = treeOf(R, h), o = {}; for (const p in t) o[p] = text(R, t[p]); return o; };
/* チームの人が、GitHubの枝へ1つコミットする。ch：{ ファイル: 中身 | null（消す） | 中身を変える関数 } */
function commit(W, hub, b, ch, m, w) { W.now += 60; const a = hub.refs[H + b], f = a ? files(hub, a) : {}; for (const p in ch) { const v = typeof ch[p] === 'function' ? ch[p](f[p] || '') : ch[p]; if (v == null) delete f[p]; else f[p] = v; } const map = {}; for (const p in f) map[p] = blob(hub, f[p]); const q = at(W, w || 'aki'), h = Z.commit(hub, { tree: tree(hub, map), p: a ? [a] : [], a: q, c: q, m: m + '\n', b }); hub.refs[H + b] = h; pushed(W, hub, b, a, h); return h; }
const fork = (hub, n, from) => { hub.refs[H + n] = hub.refs[H + (from || 'main')]; };

/* ---- 枝の保護 ---- */
function guard(W, hub, b, h, force) { const r = hub.rule; if (!r || b !== 'main') return null; const L = []; if (h === null) L.push('Cannot delete this branch'); else if (force) L.push('Cannot force-push to this branch'); else if (r.pr) L.push('Changes must be made through a pull request.'); else if (r.check) L.push('Required status check "test" is expected.'); return L.length ? ['remote: error: GH006: Protected branch update failed for refs/heads/main.', 'remote: ', ...L.map(t => 'remote: - ' + t)] : null; }

/* ---- 自動検査（Actions） ----
   .github/workflows/ にある手順書（YAML）を読んで、きっかけ（on）が合えば動かす */
function flows(hub, h) { const f = files(hub, h); return Object.keys(f).filter(p => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p)).sort().map(p => yaml(p, f[p])); }
function yaml(p, t) {
  const L = t.split('\n').map(l => l.replace(/\s+#.*$/, '')), nm = (/^name:\s*(.+)$/m.exec(t) || [])[1] || p.split('/').pop(), on = []; let sec = '', tags = false, br = null; for (const l of L) { const m = /^(\w[\w-]*):\s*(.*)$/.exec(l); if (m) { sec = m[1]; if (sec === 'on') on.push(...m[2].replace(/[[\]'"]/g, '').split(',').map(s => s.trim()).filter(Boolean)); continue; } if (sec === 'on') { const e = /^ {2}([\w]+):/.exec(l); if (e) on.push(e[1]); if (/^\s+tags:/.test(l)) tags = true; const b = /^\s+branches:\s*\[(.*)\]/.exec(l); if (b) br = b[1].replace(/['"\s]/g, '').split(','); } }
  const jobs = []; let j = null, inJ = 0; for (const l of L) { if (/^jobs:/.test(l)) { inJ = 1; continue; } if (/^\S/.test(l)) inJ = 0; if (!inJ) continue; const a = /^ {2}([\w-]+):\s*$/.exec(l); if (a) { j = { n: a[1], steps: [], os: '' }; jobs.push(j); continue; } if (!j) continue; const o = /^\s+runs-on:\s*(.+)$/.exec(l); if (o) j.os = o[1]; const s = /^\s+-?\s*(uses|run):\s*(.+)$/.exec(l); if (s) j.steps.push([s[1], s[2].replace(/^['"]|['"]$/g, '')]); } return { p, nm, on, tags, br, jobs };
}
function exec(hub, h, w) {               // 手順を上から動かす → { ok, log }
  const f = files(hub, h), log = []; let ok = true, got = 0, dep = 0; for (const j of w.jobs) { if (!j.os) { log.push(['x', `${j.n}：runs-on がありません`]); ok = false; continue; } for (const [k, v] of j.steps) { if (!ok) { log.push(['-', `${k}: ${v}（飛ばしました）`]); continue; } if (k === 'uses') { if (/^actions\/checkout@/.test(v)) { got = 1; log.push(['o', `${v}：ファイルを取り出しました`]); } else log.push(['o', v]); continue; } const m = /^(?:sh |bash |\.\/)(\S+)$/.exec(v); if (m && (!got || f[m[1]] == null)) { log.push(['x', `${v}：${m[1]}: No such file or directory${got ? '' : '（先に actions/checkout が要ります）'}`]); ok = false; continue; } if (m && m[1] === 'test.sh') { const c = RO.check(f); log.push([c.ok ? 'o' : 'x', v]); c.L.forEach(q => log.push([q.ok ? 'ok' : 'ng', q.t])); if (!c.ok) ok = false; continue; } if (m && m[1] === 'deploy.sh') { dep = 1; log.push(['o', `${v}：公開しました`]); continue; } log.push(['o', v]); } } if (!w.jobs.length || !w.jobs.some(j => j.steps.length)) { ok = false; log.push(['x', 'することが書いてありません']); } return { ok, log, dep };
}
function act(W, hub, ev, h, b, pr, tag) { for (const w of flows(hub, h)) { if (!w.on.includes(ev)) continue; if (ev === 'push' && (tag ? !w.tags : w.tags && !w.br) ) continue; if (ev === 'push' && !tag && w.br && !w.br.includes(b)) continue; const r = exec(hub, h, w); hub.runs.unshift({ id: hub.runs.length + 1, nm: w.nm, ev, h, b, pr: pr || null, ok: r.ok, log: r.log, t: W.now, dep: r.ok && r.dep }); if (r.ok && r.dep) hub.pages = h; } }
const checks = (hub, h) => { const s = {}; hub.runs.filter(r => r.h === h).forEach(r => { if (!(r.nm in s)) s[r.nm] = r; }); return Object.values(s); };

/* ---- GitHubに何かが届いたとき ---- */
const CLOSE = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+#(\d+)/gi;
const closeBy = (W, hub, t, by) => { for (const m of t.matchAll(CLOSE)) { const i = hub.issues.find(q => q.n === +m[1]); if (i && i.st === 'open') { i.st = 'closed'; i.by2 = by; } } };
function pushed(W, hub, b, a, h, tag) {
  if (h === null) { hub.prs.filter(p => p.head === b && p.st === 'open').forEach(p => { p.st = 'closed'; }); return; } act(W, hub, 'push', S.peel(hub, h), b, null, tag); if (tag) return; hub.prs.filter(p => p.st === 'open' && p.head === b).forEach(p => { act(W, hub, 'pull_request', h, b, p.n); p.rev.forEach(r => { r.old = 1; }); }); if (b === 'main') walk(hub, [h], a ? [a] : []).forEach(x => closeBy(W, hub, hub.db[x].m, 'コミット')); }

/* ---- プルリクエスト ---- */
function open(W, hub, o) { const h = hub.refs[H + o.head]; if (!h) return { err: `GitHubに「${o.head}」という枝がありません。先に push します` }; const b = hub.refs[H + (o.base || 'main')]; if (hub.prs.some(p => p.st === 'open' && p.head === o.head)) return { err: 'この枝のプルリクエストは、もう出ています' }; if (isAnc(hub, h, b)) return { err: 'main に入っていないコミットが、ありません。先に変更をコミットして push します' }; W.now += 60; const p = { n: ++hub.no, head: o.head, base: o.base || 'main', title: o.title, body: o.body || '', by: o.by || 'わたし', st: 'open', rev: [], talk: [], t: W.now }; hub.prs.push(p); act(W, hub, 'pull_request', h, o.head, p.n); return p; }
function info(hub, p) {                  // いまの様子。can：マージできるか
  const a = p.st === 'merged' ? p.b0 : hub.refs[H + p.base], h = p.st === 'merged' ? p.h0 : hub.refs[H + p.head], o = { a, h, L: [], conf: [], chk: [], why: [] }; if (!h) return Object.assign(o, { gone: 1 }); const k = Z.bases(hub, a, h)[0]; o.k = k; o.L = walk(hub, [h], [a]).reverse(); const m = mergeTrees(hub, baseTree(hub, a, h), treeOf(hub, a), treeOf(hub, h), p.base, p.head); o.conf = Object.keys(m.U); o.map = m.map; o.chk = checks(hub, h); o.diff = S.patch(hub, treeOf(hub, k), treeOf(hub, h)); o.st = S.stat(hub, treeOf(hub, k), treeOf(hub, h));
  const last = {}; p.rev.forEach(r => { last[r.by] = r; }); const R = Object.values(last); o.ok = R.some(r => r.ok); o.ng = R.some(r => !r.ok && !r.memo); const r = p.base === 'main' && hub.rule; if (o.conf.length) o.why.push(`${o.conf.join('、')} が、${p.base} とぶつかっています`); if (o.ng) o.why.push('変更を求めるレビューがあります'); if (r && r.pr && r.n && !o.ok) o.why.push('承認のレビューが、まだありません'); if (r && r.check) { const c = o.chk; if (!c.length) o.why.push('必要な自動検査が、まだ動いていません'); else if (c.some(q => !q.ok)) o.why.push('自動検査が、失敗しています'); } o.can = p.st === 'open' && !o.why.length; return o;
}
function merge(W, hub, p, how, by) {
  const i = info(hub, p); if (!i.can) return { err: i.why[0] || 'マージできません' }; W.now += 60; const me = at(W, by || 'me'), gh = Object.assign({}, WHO.gh, { t: W.now, z: W.z }), L = i.L.filter(h => hub.db[h].p.length < 2); let z; const T = tree(hub, i.map); p.b0 = i.a; p.h0 = i.h;
  if (how === 'squash') z = Z.commit(hub, { tree: T, p: [i.a], a: me, c: gh, m: `${L.length === 1 ? S.subj(hub.db[L[0]].m) : p.title} (#${p.n})\n${L.length > 1 ? '\n' + L.map(h => `* ${S.subj(hub.db[h].m)}`).join('\n\n') + '\n' : ''}`, b: p.base }); else if (how === 'rebase') { z = i.a; for (const h of L) { const c = hub.db[h], m = mergeTrees(hub, treeOf(hub, c.p[0]), treeOf(hub, z), treeOf(hub, h), p.base, p.head); if (!m.ok) return { err: '1つずつ運ぶ途中で、ぶつかりました' }; z = Z.commit(hub, { tree: tree(hub, m.map), p: [z], a: c.a, c: gh, m: c.m, b: p.base, f: h }); } } else z = Z.commit(hub, { tree: T, p: [i.a, i.h], a: me, c: gh, m: `Merge pull request #${p.n} from robo-team/${p.head}\n\n${p.title}\n`, b: p.base });
  hub.refs[H + p.base] = z; p.st = 'merged'; p.how = how; p.m = z; if (p.base === 'main') closeBy(W, hub, p.title + '\n' + p.body, `#${p.n}`); const r = hub.rule; hub.rule = null; pushed(W, hub, p.base, i.a, z); hub.rule = r; return { h: z };
}
const drop = (hub, b) => { delete hub.refs[H + b]; }, review = (W, hub, p, o) => { W.now += 60; p.rev.push(Object.assign({ t: W.now }, o)); }, issue = (W, hub, o) => { const i = Object.assign({ n: ++hub.no, st: 'open', by: 'あき', body: '', t: W.now }, o); hub.issues.push(i); return i; };
function release(W, hub, tag, t) { if (!hub.refs[TG + tag]) return { err: `GitHubに「${tag}」というタグがありません。先に push します` }; if (hub.rel.some(r => r.tag === tag)) return { err: 'このリリースは、もうあります' }; W.now += 60; const r = { tag, t: t || tag, h: S.peel(hub, hub.refs[TG + tag]) }; hub.rel.unshift(r); return r; }
G.HUB = { URL: URL0, WHO, make, files, commit, fork, guard, act, checks, flows, yaml, exec, pushed, open, info, merge, drop, review, issue, release, CLOSE };
})(typeof window === 'undefined' ? globalThis : window);
