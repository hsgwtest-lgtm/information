/* Gitの心臓部：オブジェクト（ハッシュは本物と同じSHA-1）、差分、3方向の合わせ方、名札（ref）。
   画面とは切り離してある。本物のGitと同じ結果になるかは tools/vs-git.mjs で照らし合わせる */
(function (G) {
'use strict';
const enc = new TextEncoder();

/* ================= SHA-1 ================= */
function sha1(b) {
  const n = b.length, L = ((n + 8) >> 6) + 1, w = new Uint32Array(L * 16), x = new Uint32Array(80), rot = (v, s) => ((v << s) | (v >>> (32 - s))) >>> 0;
  for (let i = 0; i < n; i++) w[i >> 2] |= b[i] << (24 - (i & 3) * 8);
  w[n >> 2] |= 0x80 << (24 - (n & 3) * 8); w[L * 16 - 1] = n * 8;
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  for (let k = 0; k < L; k++) {
    for (let t = 0; t < 80; t++) x[t] = t < 16 ? w[k * 16 + t] : rot(x[t - 3] ^ x[t - 8] ^ x[t - 14] ^ x[t - 16], 1);
    let [a, c, d, e, f] = h;
    for (let t = 0; t < 80; t++) {
      const [g, q] = t < 20 ? [(c & d) | (~c & e), 0x5a827999] : t < 40 ? [c ^ d ^ e, 0x6ed9eba1] : t < 60 ? [(c & d) | (c & e) | (d & e), 0x8f1bbcdc] : [c ^ d ^ e, 0xca62c1d6], m = (rot(a, 5) + g + f + q + x[t]) >>> 0;
      f = e; e = d; d = rot(c, 30); c = a; a = m;
    }
    h = [(h[0] + a) >>> 0, (h[1] + c) >>> 0, (h[2] + d) >>> 0, (h[3] + e) >>> 0, (h[4] + f) >>> 0];
  }
  return h.map(v => v.toString(16).padStart(8, '0')).join('');
}
const cat = (...a) => { const p = a.map(q => (typeof q === 'string' ? enc.encode(q) : q)), o = new Uint8Array(p.reduce((s, q) => s + q.length, 0)); let i = 0; p.forEach(q => { o.set(q, i); i += q.length; }); return o; };
const raw20 = h => Uint8Array.from({ length: 20 }, (_, i) => parseInt(h.substr(i * 2, 2), 16));
const hashOf = (type, body) => { const b = typeof body === 'string' ? enc.encode(body) : body; return sha1(cat(`${type} ${b.length}\0`, b)); };
const sig = q => `${q.n} <${q.e}> ${q.t} ${q.z}`;

/* ================= オブジェクト =================
   blob：中身だけ（名前は持たない） tree：名前の一覧 commit：treeと親とメモ tag：注釈つきのタグ */
const blob = (R, s) => { const h = hashOf('blob', s); if (!R.db[h]) R.db[h] = { t: 'blob', s }; return h; };
function tree(R, map) {                  // { パス: blobのハッシュ } → treeのハッシュ（フォルダは入れ子のtreeになる）
  const dir = {}, e = []; for (const p in map) { const i = p.indexOf('/'); if (i < 0) e.push(['100644', p, map[p]]); else (dir[p.slice(0, i)] = dir[p.slice(0, i)] || {})[p.slice(i + 1)] = map[p]; }
  for (const d in dir) e.push(['40000', d, tree(R, dir[d])]);
  const k = q => (q[0] === '40000' ? q[1] + '/' : q[1]); e.sort((a, b) => (k(a) < k(b) ? -1 : 1));
  const h = hashOf('tree', cat(...e.flatMap(q => [`${q[0]} ${q[1]}\0`, raw20(q[2])]))); if (!R.db[h]) R.db[h] = { t: 'tree', e }; return h;
}
const commitText = c => `tree ${c.tree}\n${c.p.map(p => `parent ${p}\n`).join('')}author ${sig(c.a)}\ncommitter ${sig(c.c)}\n\n${c.m}`;
const commit = (R, c) => { const h = hashOf('commit', commitText(c)); if (!R.db[h]) R.db[h] = Object.assign({ t: 'commit' }, c); return h; };      // c.b：どの枝で生まれたか（絵を並べるためだけの控え。ハッシュには入らない）
const tagText = t => `object ${t.o}\ntype commit\ntag ${t.n}\ntagger ${sig(t.a)}\n\n${t.m}`;
const tagObj = (R, t) => { const h = hashOf('tag', tagText(t)); R.db[h] = Object.assign({ t: 'tag' }, t); return h; };
function flat(R, h, pre, out) { out = out || {}; pre = pre || ''; if (h) for (const [m, n, id] of R.db[h].e) m === '40000' ? flat(R, id, pre + n + '/', out) : (out[pre + n] = id); return out; }
const C = (R, h) => R.db[h], treeOf = (R, h) => (h ? flat(R, R.db[h].tree) : {}), text = (R, h) => (h ? R.db[h].s : '');
const same = (a, b) => { const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => a[k] === b[k]); };

/* ================= 差分 =================
   行ごとに比べて、変わった所のかたまりを返す [{ i1, n1, i2, n2 }]。1が前、2が後 */
const lines = t => (t === '' ? [] : t.replace(/\n$/, '').split('\n'));
function diff(a, b) {
  const n = a.length, m = b.length, A = new Uint8Array(n), B = new Uint8Array(m); let s = 0, e = 0; while (s < n && s < m && a[s] === b[s]) s++; while (e < n - s && e < m - s && a[n - 1 - e] === b[m - 1 - e]) e++;
  const N = n - s - e, M = m - s - e, D = Array.from({ length: N + 1 }, () => new Uint16Array(M + 1)); for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) D[i][j] = a[s + i] === b[s + j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  for (let i = 0, j = 0; i < N || j < M;) { if (i < N && j < M && a[s + i] === b[s + j]) { i++; j++; } else if (j >= M || (i < N && D[i + 1][j] >= D[i][j + 1])) A[s + i++] = 1; else B[s + j++] = 1; }
  slide(a, A, B); slide(b, B, A);
  const out = []; for (let i = 0, j = 0; i < n || j < m;) { if (A[i] || B[j]) { const h = { i1: i, n1: 0, i2: j, n2: 0 }; while (A[i]) { i++; h.n1++; } while (B[j]) { j++; h.n2++; } out.push(h); } else { i++; j++; } } return out;
}
/* 同じ行が続いて、かたまりの置き場所が何通りもあるとき、相手のかたまりとそろう所か、いちばん下へ寄せる（本物と同じ決まり） */
function slide(l, F, O) {
  const n = l.length; let i = 0, j = 0;
  while (i < n) {
    if (!F[i]) { while (O[j]) j++; i++; j++; continue; }
    let s = i, e = i; while (e < n && F[e]) e++; let jj = j, hit = -1; while (O[jj]) jj++; if (jj > j) hit = e;
    while (s > 0 && l[s - 1] === l[e - 1] && !F[s - 1]) { F[--s] = 1; F[--e] = 0; jj--; while (jj > 0 && O[jj - 1]) jj--; if (O[jj]) hit = e; }
    while (e < n && l[s] === l[e] && !F[e]) { F[s++] = 0; F[e++] = 1; while (O[jj]) jj++; jj++; if (O[jj]) hit = e; while (e < n && F[e]) e++; }
    if (hit >= 0) while (e > hit && s > 0 && l[s - 1] === l[e - 1]) { F[--s] = 1; F[--e] = 0; }
    i = e; j = 0; for (let k = 0, q = 0; k < e;) { if (F[k]) { k++; continue; } while (O[q]) q++; k++; q++; j = q; }
  }
}
/* 3方向の合わせ方：もとの姿 o から、a と b がそれぞれ変えた所を重ねる。
   片方だけが変えた所はそのまま採り、重なったり隣り合ったりした所は衝突（コンフリクト）にする */
function merge3(ot, at, bt, la, lb) {
  const o = lines(ot), side = [lines(at), lines(bt)], ed = side.map((s, w) => diff(o, s).map(h => ({ w, s: h.i1, e: h.i1 + h.n1, d: h.n2 - h.n1 }))), grp = [];
  for (const x of ed[0].concat(ed[1]).sort((p, q) => p.s - q.s || p.e - q.e)) { const g = grp[grp.length - 1]; if (g && x.s <= g.e) { g.e = Math.max(g.e, x.e); g.by |= 1 << x.w; } else grp.push({ s: x.s, e: x.e, by: 1 << x.w }); }
  const cut = (w, s, e) => { let i = s, j = e; for (const x of ed[w]) { if (x.e <= s && !(x.s === s && x.e === s)) i += x.d; if (x.e <= e) j += x.d; } return side[w].slice(i, j); };      // もとの s〜e 行にあたる、その人の行
  let part = [], at0 = 0; const put = (l, c) => { if (l.length || c) part.push({ k: '=', l, c }); };
  for (const g of grp) {
    put(o.slice(at0, g.s)); at0 = g.e; const A = cut(0, g.s, g.e), B = cut(1, g.s, g.e); if (g.by < 3) { put(g.by === 1 ? A : B, 1); continue; }
    const D = diff(A, B); if (!D.length) { put(A); continue; } let i = 0; for (const h of D) { put(A.slice(i, h.i1)); part.push({ k: 'x', a: A.slice(h.i1, h.i1 + h.n1), b: B.slice(h.i2, h.i2 + h.n2) }); i = h.i1 + h.n1; } put(A.slice(i));      // 両方に同じ行があれば、衝突の外へ出す
  } put(o.slice(at0));
  for (let k = 0; k < part.length; k++) { if (part[k].k !== 'x') continue; for (;;) { let j = k + 1, mid = []; while (part[j] && part[j].k === '=' && !part[j].c) mid = mid.concat(part[j++].l); if (!part[j] || part[j].k !== 'x' || mid.length > 3) break; const q = part[j]; part.splice(k, j - k + 1, { k: 'x', a: [...part[k].a, ...mid, ...q.a], b: [...part[k].b, ...mid, ...q.b] }); } }      // 近い衝突どうし（間が3行まで）は、1つにまとめる
  part = part.reduce((r, p) => { const z = r[r.length - 1]; if (p.k === '=' && z && z.k === '=') z.l = z.l.concat(p.l); else if (p.k === 'x' || p.l.length) r.push({ ...p }); return r; }, []); const n = part.filter(p => p.k === 'x').length, t = part.flatMap(p => (p.k === '=' ? p.l : ['<<<<<<< ' + la, ...p.a, '=======', ...p.b, '>>>>>>> ' + lb])); return { t: t.length ? t.join('\n') + '\n' : '', n, part };
}
/* 印（<<<<<<< ======= >>>>>>>）の入った文を、画面で直すための部品に分ける */
function parts(t) { const P = []; let m = null, s = 0; for (const l of lines(t)) { if (/^<<<<<<< /.test(l) && !m) { m = { k: 'x', a: [], b: [], la: l.slice(8), lb: '' }; s = 1; } else if (s === 1 && l === '=======') s = 2; else if (s === 2 && /^>>>>>>> /.test(l)) { m.lb = l.slice(8); P.push(m); m = null; s = 0; } else if (s === 1) m.a.push(l); else if (s === 2) m.b.push(l); else { const z = P[P.length - 1]; z && z.k === '=' ? z.l.push(l) : P.push({ k: '=', l: [l] }); } } return m ? null : P; }
const marked = t => /^<{7} /m.test(t) || /^>{7} /m.test(t);

/* ================= 歴史をたどる ================= */
const anc = (R, ...hs) => { const s = new Set(), q = hs.filter(Boolean); while (q.length) { const h = q.pop(); if (s.has(h) || !R.db[h]) continue; s.add(h); q.push(...R.db[h].p); } return s; };
const isAnc = (R, a, b) => !!a && !!b && anc(R, b).has(a);
function bases(R, a, b) { const B = anc(R, b), c = [...anc(R, a)].filter(h => B.has(h)); return c.filter(h => !c.some(k => k !== h && isAnc(R, h, k))); }
/* 新しい順に並べる（親は必ず子のあと）。topo：枝ごとにまとめる */
function walk(R, tips, not, topo) {
  const S = anc(R, ...tips), N = not ? anc(R, ...not) : new Set(); N.forEach(h => S.delete(h)); const kid = {}; S.forEach(h => R.db[h].p.forEach(p => { if (S.has(p)) kid[p] = (kid[p] || 0) + 1; }));
  let n = 0; const at = {}, put = h => { if (at[h] == null) at[h] = n++; }; [...new Set(tips)].forEach(h => S.has(h) && put(h)); const time = h => R.db[h].c.t, out = [], Q = [];
  if (topo) { const st = [...new Set(tips)].filter(h => S.has(h) && !kid[h]).sort((a, b) => time(a) - time(b) || at[b] - at[a]); while (st.length) { const h = st.pop(); out.push(h); R.db[h].p.forEach(p => { if (S.has(p) && !--kid[p]) st.push(p); }); } return out; }
  const seen = new Set(); tips.forEach(h => { if (S.has(h) && !seen.has(h)) { seen.add(h); Q.push(h); } }); while (Q.length) { let b = 0; Q.forEach((h, i) => { if (time(h) > time(Q[b])) b = i; }); const h = Q.splice(b, 1)[0]; out.push(h); R.db[h].p.forEach(p => { if (S.has(p) && !seen.has(p)) { seen.add(p); Q.push(p); } }); } return out;
}
/* 2つの姿を、共通のもとを見ながら合わせる。→ { map: 合わさったファイル, U: 衝突, wt: 印の入った文, msg } */
function mergeTrees(R, B, A, T, la, lb) {
  const map = {}, U = {}, wt = {}, msg = [], all = [...new Set([...Object.keys(B), ...Object.keys(A), ...Object.keys(T)])].sort();
  for (const p of all) {
    const b = B[p], a = A[p], t = T[p]; if (a === t) { if (a) map[p] = a; continue; } if (b === a) { if (t) map[p] = t; continue; } if (b === t) { if (a) map[p] = a; continue; }
    if (a && t) { const m = merge3(text(R, b), text(R, a), text(R, t), la, lb); msg.push(`Auto-merging ${p}`); if (m.n) { U[p] = [b || null, a, t]; wt[p] = m.t; msg.push(`CONFLICT (${b ? 'content' : 'add/add'}): Merge conflict in ${p}`); } else map[p] = blob(R, m.t); continue; }
    U[p] = [b, a || null, t || null]; wt[p] = text(R, a || t); msg.push(a ? `CONFLICT (modify/delete): ${p} deleted in ${lb} and modified in ${la}.  Version ${la} of ${p} left in tree.` : `CONFLICT (modify/delete): ${p} deleted in ${la} and modified in ${lb}.  Version ${lb} of ${p} left in tree.`);
  }
  return { map, U, wt, msg, ok: !Object.keys(U).length };
}
/* 共通のもとが2つ以上あるときは、先にそれらを合わせて仮のもとを作る */
function baseTree(R, a, b) { const L = bases(R, a, b); if (!L.length) return {}; let h = L[0], m = treeOf(R, h); for (const k of L.slice(1)) { const r = mergeTrees(R, baseTree(R, h, k), m, treeOf(R, k), 'Temporary merge branch 1', 'Temporary merge branch 2'); m = Object.assign({}, r.map); for (const p in r.wt) m[p] = blob(R, r.wt[p]); } return m; }

/* ================= 無視の決まり（.gitignore） ================= */
function ignorer(t) {
  const L = lines(t || '').map(s => s.replace(/\s+$/, '')).filter(s => s && s[0] !== '#').map(s => { const neg = s[0] === '!'; if (neg) s = s.slice(1); const dir = /\/$/.test(s); if (dir) s = s.slice(0, -1); const any = !s.includes('/'); if (s[0] === '/') s = s.slice(1); return { neg, dir, any, re: new RegExp('^' + s.split('**').map(q => q.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')).join('.*') + '$') }; });
  return p => { const seg = p.split('/'); for (let i = 1; i <= seg.length; i++) { const q = seg.slice(0, i).join('/'), isDir = i < seg.length; let hit = null; for (const r of L) if ((!r.dir || isDir) && r.re.test(r.any ? seg[i - 1] : q)) hit = !r.neg; if (hit) return true; } return false; };
}

G.GIT = { sha1, hashOf, blob, tree, commit, tagObj, commitText, tagText, flat, C, treeOf, text, same, lines, diff, merge3, parts, marked, anc, isAnc, bases, walk, mergeTrees, baseTree, ignorer, sig };
})(typeof window === 'undefined' ? globalThis : window);
