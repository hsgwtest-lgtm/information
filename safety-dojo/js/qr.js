/* QRコード（バイト、誤り訂正M、型番1〜10）。いま開いている場所のアドレスから作るので、社内のサーバーに置いても正しく出る */
(function (G) {
'use strict';
const T = [0, [26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4], [196, 18, 4], [242, 22, 4], [292, 22, 5], [346, 26, 5]];      // 全体の語数、誤り訂正の語数、ブロックの数
const E = [], L = []; for (let i = 0, x = 1; i < 255; i++) { E[i] = x; L[x] = i; x <<= 1; if (x > 255) x ^= 285; } const mul = (a, b) => (a && b ? E[(L[a] + L[b]) % 255] : 0);
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
const room = v => Math.floor(((T[v][0] - T[v][1] * T[v][2]) * 8 - (v > 9 ? 20 : 12)) / 8);

/* 文字を語の列にして、誤り訂正をつける */
function words(B, v) {
  const [tot, ec, nb] = T[v], nd = tot - ec * nb, bit = [], put = (x, n) => { while (n--) bit.push(x >> n & 1); }; put(4, 4); put(B.length, v > 9 ? 16 : 8); B.forEach(b => put(b, 8)); put(0, Math.min(4, nd * 8 - bit.length)); while (bit.length % 8) bit.push(0);
  const D = []; for (let i = 0; i < bit.length; i += 8) D.push(parseInt(bit.slice(i, i + 8).join(''), 2)); for (let p = 236; D.length < nd; p ^= 253) D.push(p);
  let g = [1]; for (let i = 0; i < ec; i++) { const n = g.concat(0); g.forEach((c, j) => { n[j + 1] ^= mul(c, E[i]); }); g = n; }
  const sh = Math.floor(nd / nb), K = []; for (let b = 0, o = 0; b < nb; b++) { const d = D.slice(o, o += sh + (b >= nb - nd % nb ? 1 : 0)), r = d.concat(Array(ec).fill(0)); d.forEach((_, i) => { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }); K.push([d, r.slice(d.length)]); }
  const C = []; for (let i = 0; i <= sh; i++) K.forEach(([d]) => { if (i < d.length) C.push(d[i]); }); for (let i = 0; i < ec; i++) K.forEach(([, e]) => C.push(e[i])); return C;
}
/* 読みにくい並びほど、点が高い */
function penalty(M) {
  const n = M.length; let p = 0, dark = 0; const line = a => { let r = 1; for (let i = 1; i <= n; i++) { if (i < n && a[i] === a[i - 1]) r++; else { if (r > 4) p += r - 2; r = 1; } } const s = a.join(''); for (let i = 0; i + 11 <= n; i++) { const q = s.substr(i, 11); if (q === '10111010000' || q === '00001011101') p += 40; } };
  for (let y = 0; y < n; y++) { line(M[y]); line(M.map(r => r[y])); for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; } } return p + Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
}
/* 白黒の升（1が黒）。長すぎるときは null */
function matrix(text, mask) {
  const B = [...new TextEncoder().encode(text)]; let v = 1; while (v < 11 && B.length > room(v)) v++; if (v > 10) return null;
  const n = 17 + 4 * v, M = Array.from({ length: n }, () => Array(n).fill(0)), F = M.map(r => r.slice()), set = (y, x, d) => { if (y >= 0 && x >= 0 && y < n && x < n) { M[y][x] = d ? 1 : 0; F[y][x] = 1; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  [[3, 3], [3, n - 4], [n - 4, 3]].forEach(([a, b]) => { for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(a + y, b + x, d !== 2 && d !== 4); } });
  const A = v < 2 ? [] : v < 7 ? [6, 10 + 4 * v] : [6, 8 + 2 * v, 10 + 4 * v]; A.forEach(a => A.forEach(b => { if ((a < 8 && (b < 8 || b > n - 9)) || (a > n - 9 && b < 8)) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(a + y, b + x, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const b = v << 12 | r; for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = i / 3 | 0; set(x, y, b >> i & 1); set(y, x, b >> i & 1); } }
  const form = m => { let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const b = (m << 10 | r) ^ 0x5412, q = i => b >> i & 1; for (let i = 0; i < 6; i++) set(i, 8, q(i)); set(7, 8, q(6)); set(8, 8, q(7)); set(8, 7, q(8)); for (let i = 9; i < 15; i++) set(8, 14 - i, q(i)); for (let i = 0; i < 8; i++) set(8, n - 1 - i, q(i)); for (let i = 8; i < 15; i++) set(n - 15 + i, 8, q(i)); set(n - 8, 8, 1); }; form(0);
  const C = words(B, v); let k = 0; for (let r = n - 1; r > 0; r -= 2) { if (r === 6) r = 5; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = r - j, y = (r + 1) & 2 ? i : n - 1 - i; if (!F[y][x]) { M[y][x] = k < C.length * 8 ? C[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++; } } }
  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASK[m](x, y) === 0) M[y][x] ^= 1; }; let best = mask; if (best == null) { let lo = 1e9; for (let m = 0; m < 8; m++) { flip(m); form(m); const p = penalty(M); if (p < lo) { lo = p; best = m; } flip(m); } } flip(best); form(best); return M;
}
/* まわりに4升の余白をつけた絵 */
const svg = text => { const M = matrix(text); if (!M) return ''; const n = M.length + 8; let d = ''; M.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x]) { let w = 1; while (r[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } }); return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="このアプリを開くQRコード"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`; };
G.QR = { matrix, svg };
})(typeof window === 'undefined' ? globalThis : window);
