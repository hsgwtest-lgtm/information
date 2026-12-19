/* 履歴の並べ方：コミットを、左から右（古い→新しい）・下から上（main が一番下）のます目に置く。
   3Dの棚と、2Dの図（ゴール、教材）の両方で使う。mem に覚えておき、一度置いたコミットはなるべく動かさない */
(function (G) {
'use strict';
const Z = G.GIT, S = G.SH, { H, RM, TG, peel, head, br } = S;
const LINE = ['#1c7a58', '#2f74d8', '#e8762c', '#8a5cc7', '#d9588a', '#1597a5'];
const memo = () => ({ lane: {}, nm: { main: 0 }, seen: {}, no: 0, ghost: 1 });
/* hub：GitHubの棚（HEADや控えの名札を出さない）、tags 0：タグを出さない、max：見せる列の数 */
function arrange(R, mem, o) {
  o = o || {}; const tips = [...new Set([...Object.keys(R.refs).filter(k => o.tags !== 0 || !k.startsWith(TG)).map(k => peel(R, R.refs[k])), ...(o.hub || !R.on ? [] : [head(R), R.st && R.st.op === 'rebase' ? R.st.orig : null])].filter(Boolean))], live = Z.anc(R, ...tips), all = new Set(live);
  for (const h of live) if (!mem.seen[h]) mem.seen[h] = ++mem.no;
  const gh = o.hub || !mem.ghost ? [] : Object.keys(mem.seen).filter(h => !live.has(h) && R.db[h] && !mem.seen[h].x).sort((a, b) => mem.seen[b] - mem.seen[a]).slice(0, 6); gh.forEach(h => all.add(h)); const col = {}; const C = h => { if (col[h] != null) return col[h]; const p = R.db[h].p.filter(x => R.db[x]); return (col[h] = p.length ? Math.max(...p.map(C)) + 1 : 0); }; all.forEach(C);
  const order = [...all].sort((a, b) => (gh.includes(a) ? 1 : 0) - (gh.includes(b) ? 1 : 0) || col[a] - col[b] || mem.seen[a] - mem.seen[b]), used = {}, take = (c, l, h) => { used[c + ',' + l] = h; }, free = (c, l, h) => { const q = used[c + ',' + l]; return !q || q === h; }, pos = {}, nm = h => { const b = R.db[h].b || 'main'; return b === '(HEAD)' ? '(HEAD)' + (mem.seen[h] || 0) : b; };
  /* もう場所が決まっているコミットを先に置く */
  for (const h of order) if (mem.lane[h] != null && !gh.includes(h) && free(col[h], mem.lane[h], h)) { pos[h] = mem.lane[h]; take(col[h], pos[h], h); }
  const run = (c0, c1, l, me) => { for (let c = c0; c <= c1; c++) if (!free(c, l, me)) return false; return true; };
  for (const h of order) { if (pos[h] != null) continue; const g = gh.includes(h), b = nm(h), ps = R.db[h].p.filter(x => pos[x] != null), par = ps[0], c = col[h]; let l; const same = par && nm(par) === b && pos[par] != null ? pos[par] : null, want = b === 'main' ? 0 : same != null && same > 0 ? same : null; if (want != null && free(c, want, h)) l = want; else { l = b === 'main' && !g ? 0 : 1; const from = par != null ? col[par] + 1 : c; while (!run(Math.min(from, c), c, l, h) || (l === 0 && b !== 'main')) l++; } pos[h] = l; take(c, l, h); if (!g) mem.lane[h] = l; }
  /* 長い歴史は、新しいほうだけを見せる（max 列まで） */
  let cut = 0, lo = 0; if (o.max) { const mx = Math.max(0, ...[...all].map(h => col[h])); lo = Math.max(0, mx - o.max + 1); if (lo) for (const h of [...all]) if (col[h] < lo) { all.delete(h); cut++; } }
  const E = []; for (const h of all) R.db[h].p.forEach((p, i) => { if (all.has(p)) E.push({ a: p, b: h, i, g: gh.includes(h) ? 1 : 0 }); });
  const c0 = lo, N = [...all].map(h => ({ h, c: col[h] - c0, l: pos[h], g: gh.includes(h) ? 1 : 0, b: nm(h) })); const refs = []; const cur = o.hub ? null : br(R); for (const k of Object.keys(R.refs).sort()) { const h = peel(R, R.refs[k]); if (k.startsWith(H)) refs.push({ n: k.slice(H.length), k: 'b', h, cur: k.slice(H.length) === cur ? 1 : 0 }); else if (k.startsWith(RM)) refs.push({ n: k.slice(RM.length), k: 'r', h }); else if (k.startsWith(TG) && o.tags !== 0) refs.push({ n: k.slice(TG.length), k: 't', h }); } if (!o.hub && R.on && !cur && head(R)) refs.push({ n: 'HEAD', k: 'h', h: head(R), cur: 1 }); const rk = { h: 0, b: 1, r: 2, t: 3 }; refs.sort((a, b) => (b.cur || 0) - (a.cur || 0) || rk[a.k] - rk[b.k] || (a.n === 'main' ? -1 : b.n === 'main' ? 1 : 0));
  return { N, E, refs, cols: N.length ? Math.max(...N.map(n => n.c)) + 1 : 0, lanes: N.length ? Math.max(...N.map(n => n.l)) + 1 : 0, at: Object.fromEntries(N.map(n => [n.h, n])), cut };
}
/* 枝ごとの線の色：列の高さで決める */
const color = l => LINE[l % LINE.length];
/* 線の通り道（ます目の座標）。枝分かれは親のすぐ右で上がり、合流は子のすぐ左で下がる */
function wire(a, b) { if (a.l === b.l) return [[a.c, a.l], [b.c, b.l]]; if (b.l > a.l) return [[a.c, a.l], [a.c + 0.28, a.l], [a.c + 0.72, b.l], [b.c, b.l]]; return [[a.c, a.l], [b.c - 0.72, a.l], [b.c - 0.28, b.l], [b.c, b.l]]; }
G.GRAPH = { arrange, memo, color, LINE, wire };
})(typeof window === 'undefined' ? globalThis : window);
