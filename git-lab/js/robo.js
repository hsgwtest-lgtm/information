/* 題材の「あいさつロボ」：テキストファイルの中身を読んで、姿を決める。2Dの絵もここで描く（3Dは robo3d.js） */
(function (G) {
'use strict';
const COL = { 青: '#2f74d8', 赤: '#dc4436', 黄: '#f2b91f', 緑: '#27a35f', 白: '#f3f0e6', 黒: '#3b484b', 紫: '#7c59c4', 水色: '#63bbe4', 桃: '#ee84a6', 橙: '#f07f2c' }, RAW = '#d3ccb8';
const LAMP = { 緑: '#2fd27c', 黄: '#ffd23a', 赤: '#ff5548', 青: '#4aa8ff', 白: '#fffbe6', 消灯: '' };
/* 設定の名前 → 書くファイル、使える値 */
const SPEC = {
  からだ: { k: 'body', f: 'color.txt', v: Object.keys(COL) }, ランプ: { k: 'lamp', f: 'color.txt', v: Object.keys(LAMP) }, 目: { k: 'eye', f: 'face.txt', v: ['まる', 'ほし', 'ハート', 'ほそめ', 'しかく'] }, 口: { k: 'mouth', f: 'face.txt', v: ['にっこり', 'まっすぐ', 'おー'] },
  あたま: { k: 'head', f: 'parts.txt', v: ['アンテナ', 'ぼうし', 'リボン', 'かんむり', 'プロペラ', 'なし'] }, 手: { k: 'hand', f: 'parts.txt', v: ['まる', 'ハサミ', 'ドリル', 'はた', 'ブラシ'] }, 足: { k: 'foot', f: 'parts.txt', v: ['車輪', '足', 'キャタピラ', 'ばね'] }, 動き: { k: 'move', f: 'move.txt', v: ['手をふる', 'ジャンプ', 'くるくる', 'おじぎ', 'うなずく'] }
};
const FILES = ['color.txt', 'face.txt', 'parts.txt', 'move.txt'], KEYS = f => Object.keys(SPEC).filter(k => SPEC[k].f === f);
/* 中身のひな形。設定の行の間は空ける（となり合った行を別々の人が変えると、ぶつかるため） */
const file = (f, o) => KEYS(f).map(k => `${k}: ${o[k]}`).join('\n\n') + '\n';
const DEF = { からだ: '青', ランプ: '緑', 目: 'まる', 口: 'にっこり', あたま: 'アンテナ', 手: 'まる', 足: '車輪', 動き: '手をふる' };
/* { ファイル名: 中身 } → 姿。x：衝突している設定、bad：読めない行 */
function look(files) {
  const a = { x: {}, bad: [], has: {} }; for (const f of FILES) {
    const t = files[f]; if (t == null) continue; a.has[f] = 1; let side = 0; const seen = {}, two = [{}, {}]; t.split('\n').forEach((l, i) => {
      if (/^<{7}( |$)/.test(l)) { side = 1; a.mark = 1; return; } if (/^={7}$/.test(l) && side) { side = 2; return; } if (/^>{7}( |$)/.test(l)) { side = 0; a.mark = 1; return; } const s = l.trim(); if (!s || s[0] === '#') return; const m = /^([^:：]+?)\s*[:：]\s*(.*)$/.exec(s), q = m && SPEC[m[1]];
      if (!m) { a.bad.push({ f, n: i + 1, l: s, why: '「名前: 値」の形になっていません' }); return; } if (!q || q.f !== f) { a.bad.push({ f, n: i + 1, l: s, why: `「${m[1]}」という設定はありません` }); return; } if (!q.v.includes(m[2])) { a.bad.push({ f, n: i + 1, l: s, why: m[2] ? `「${m[2]}」という値は使えません` : '値がありません', k: q.k }); if (!side) a[q.k] = a[q.k] || ''; return; }
      if (side) two[side - 1][q.k] = m[2]; else { if (seen[q.k]) a.bad.push({ f, n: i + 1, l: s, why: `「${m[1]}」が2回書いてあります` }); seen[q.k] = 1; a[q.k] = m[2]; }
    }); for (const k of new Set([...Object.keys(two[0]), ...Object.keys(two[1])])) { const [p, q] = [two[0][k], two[1][k]]; if (p !== q) a.x[k] = [p || '', q || '']; a[k] = p || q; }
  } a.more = Object.keys(files).filter(f => !FILES.includes(f)).sort(); return a;
}
const key = a => ['body', 'lamp', 'eye', 'mouth', 'head', 'hand', 'foot', 'move'].map(k => a[k] || '').join('|') + '|' + Object.keys(a.x || {}).sort().map(k => k + a.x[k]).join() + '|' + ((a.bad || []).length ? 'NG' : '') + Object.keys(a.has || {}).join();
/* 自動検査（test.sh）の中身：設定の値が、すべて正しいか */
function check(files) { const a = look(files), o = []; for (const f of FILES) if (files[f] != null) for (const k of KEYS(f)) { const q = SPEC[k].k, b = a.bad.find(z => z.k === q); o.push(b ? { ok: 0, t: `${f}:${b.n} ${b.l} … ${b.why}` } : a[q] ? { ok: 1, t: `${k}: ${a[q]}` } : { ok: 0, t: `${f} に「${k}」がありません` }); } a.bad.filter(b => !b.k).forEach(b => o.push({ ok: 0, t: `${b.f}:${b.n} ${b.l} … ${b.why}` })); if (files['color.txt'] == null) o.push({ ok: 0, t: 'color.txt がありません' }); return { ok: o.every(q => q.ok), L: o }; }

/* ================= 2Dの絵（教材の図、コミットの説明、ゴール） =================
   足もとの中央が原点。高さはおよそ96 */
const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); };
const R = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`, O = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`, P = (d, f, s, w) => `<path d="${d}" fill="${f || 'none'}"${s ? ` stroke="${s}" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return d + 'Z'; }, heart = (x, y, r) => `M${x} ${y + r * 0.95}C${x - r * 1.7} ${y - r * 0.1} ${x - r * 0.8} ${y - r * 1.3} ${x} ${y - r * 0.35}C${x + r * 0.8} ${y - r * 1.3} ${x + r * 1.7} ${y - r * 0.1} ${x} ${y + r * 0.95}Z`;
function draw(a) {
  const ng = a.bad && a.bad.length, E = '#aef7dd', DK = '#3c474a', two = (a.x || {}).body, c = COL[a.body] || RAW, hasP = a.has && a.has['parts.txt'], foot = a.foot, y0 = hasP && foot ? -15 : -1; let s = '';
  const box = (x, y, w, h, r) => { const one = (f, cx, cw, id) => `<g${id ? ` clip-path="inset(0 ${id === 1 ? w / 2 : 0}px 0 ${id === 2 ? w / 2 : 0}px)"` : ''}>${R(x, y, w, h, r, f)}${R(x, y + h - 6, w, 6, Math.min(r, 3), shade(f, -0.16))}${R(x + 3, y + 1.5, w - 6, 3, 1.5, shade(f, 0.28))}</g>`; return two ? one(COL[two[0]] || RAW, x, w / 2, 1) + one(COL[two[1]] || RAW, x, w / 2, 2) + P(`M${x + w / 2} ${y - 1}l-3 ${h * 0.28}l6 ${h * 0.2}l-6 ${h * 0.24}l3 ${h * 0.34}`, '', '#17251f', 1.6) : one(c); };
  /* 足 */
  if (hasP && foot === '車輪') for (const x of [-17, 17]) s += O(x, -9.5, 9.5, '#2b3537') + O(x, -9.5, 4, '#aeb8b5'); if (hasP && foot === '足') for (const x of [-10, 10]) s += R(x - 3.5, -17, 7, 12, 2, '#77837f') + R(x - 8, -8, 16, 8, 3.5, DK); if (hasP && foot === 'キャタピラ') for (const x of [-16, 16]) s += R(x - 8.5, -15, 17, 15, 5, '#2b3537') + [0, 1, 2].map(i => R(x - 8.5, -12.5 + i * 4.2, 17, 1.6, 0.6, '#65716e')).join(''); if (hasP && foot === 'ばね') s += P('M-9 -14.5h18M-10 -10.5l20 -3M-10 -6.5l20 -3M-10 -2.5l20 -3', '', '#8d9793', 2.6) + R(-12, -2.5, 24, 2.5, 1.2, DK);
  /* 腕と手 */
  const hand = a.hand, ay = y0 - 27, up = hand === 'はた'; if (hasP && hand) for (const q of [-1, 1]) { const lift = up && q > 0, hx = q * (lift ? 33 : 30), hy = lift ? ay - 10 : ay + 15; s += P(`M${q * 21} ${ay}L${hx} ${hy}`, '', '#77837f', 5); if (hand === 'まる' || (up && q < 0)) s += O(hx, hy + 1, 5.8, '#cbc5b2') + O(hx - 0.4, hy + 0.5, 5, '#f6f3e9'); if (hand === 'ハサミ') s += P(`M${hx - 5} ${hy + 10}c-4 -5 -1 -10 5 -10c6 0 9 5 5 10`, '', '#f0641f', 4); if (hand === 'ドリル') s += P(`M${hx - 5.5} ${hy - 1}h11l-5.5 15z`, '#aeb8b5') + P(`M${hx - 4} ${hy + 3.5}l8 -2M${hx - 2.6} ${hy + 7.5}l5 -1.4`, '', '#6c7775', 1.3); if (hand === 'ブラシ') s += R(hx - 6, hy - 1, 12, 5, 1.5, '#c99f6b') + [0, 1, 2, 3].map(i => R(hx - 5.4 + i * 3, hy + 4, 1.9, 6, 0.6, '#2267cf')).join(''); if (lift) s += R(hx - 1.2, hy - 34, 2.4, 40, 1, '#8d9793') + P(`M${hx + 1} ${hy - 34}h17l-4 5.5l4 5.5h-17z`, '#d7332a') + O(hx, hy + 1, 5.2, '#f4f1e6'); }
  /* からだ */
  s += R(-6, y0 - 39, 12, 6, 2, '#77837f') + box(-22, y0 - 35, 44, 34, 8); if (a.has && a.has['color.txt']) s += O(11, y0 - 24, 4.4, '#2b3537') + (LAMP[a.lamp] ? O(11, y0 - 24, 3.4, LAMP[a.lamp]) : O(11, y0 - 24, 3.2, '#6d7a76')); s += R(-15, y0 - 27, 14, 7, 1.5, 'rgba(255,255,255,.82)') + R(-12.5, y0 - 24.4, 9, 1.8, 0.8, '#53635b');
  /* あたま */
  const hy = y0 - 73; for (const q of [-1, 1]) s += R(q * 26 - 3.5, hy + 11, 7, 13, 2.5, '#8d9793');
  if (hasP && a.head === 'ぼうし') s = P(`M0 0`) + s; s += box(-24.5, hy, 49, 35, 8.5) + R(-19, hy + 6, 38, 22, 5, '#17251f');
  const ey = hy + 14.5; if (ng) for (const x of [-9, 9]) s += P(`M${x - 4} ${ey - 4}l8 8M${x + 4} ${ey - 4}l-8 8`, '', '#ff7b6e', 2.6); else if (a.has && a.has['face.txt']) { for (const x of [-9, 9]) s += { まる: O(x, ey, 3.7, E), ほし: P(star(x, ey, 5.4), E), ハート: P(heart(x, ey, 4.4), '#ff9fb4'), ほそめ: P(`M${x - 4} ${ey + 1.6}q4 -5.4 8 0`, '', E, 2.5), しかく: R(x - 3.5, ey - 3.5, 7, 7, 1, E) }[a.eye] || ''; s += { にっこり: P(`M-5 ${hy + 21.4}q5 4.6 10 0`, '', E, 2.2), まっすぐ: P(`M-5 ${hy + 23}h10`, '', E, 2.2), おー: O(0, hy + 23, 2.9, E) + O(0, hy + 23, 1.3, '#17251f') }[a.mouth] || ''; }
  if (hasP) s += { アンテナ: R(-1.2, hy - 12, 2.4, 13, 1, '#8d9793') + O(0, hy - 14, 4.6, '#f0641f'), ぼうし: P(`M-23 ${hy + 2}c0 -21 46 -21 46 0z`, '#f6c61d') + R(-27, hy, 54, 4.6, 2.3, '#e0ad0c') + R(-2.2, hy - 14.5, 4.4, 14, 2, '#fbe07a'), リボン: P(`M0 ${hy - 2}l-15 -8.5v15zM0 ${hy - 2}l15 -8.5v15z`, '#e0457b') + O(0, hy - 2, 4.4, '#b92f61'), かんむり: P(`M-15 ${hy + 1}v-13l7.5 6.5l7.5 -10l7.5 10l7.5 -6.5v13z`, '#f2b91f') + R(-15, hy - 2.4, 30, 3.6, 1, '#cf9a0c') + O(0, hy - 6.4, 1.9, '#d7332a'), プロペラ: R(-1.4, hy - 9, 2.8, 10, 1, '#8d9793') + `<ellipse cx="-10.5" cy="${hy - 10.4}" rx="11" ry="2.8" fill="#2267cf"/><ellipse cx="10.5" cy="${hy - 10.4}" rx="11" ry="2.8" fill="#2267cf"/>` + O(0, hy - 10.4, 2.8, '#17251f') }[a.head] || '';
  const oth = Object.keys(a.x || {}).filter(k => k !== 'body'); if (oth.length) s += O(27, hy - 5, 8.5, '#c5281f') + `<text x="27" y="${hy - 0.8}" text-anchor="middle" font-size="12" font-weight="700" style="fill:#fff">!</text>`; return s;
}
/* 1つの絵として返す。w：幅 */
const svg = (a, w, o) => `<svg class="rb ${(o && o.cls) || ''}" viewBox="-46 -110 92 114" width="${w}" height="${Math.round(w * 114 / 92)}" aria-hidden="true">${draw(a)}</svg>`;
/* ことばでの説明：読み上げや、コミットの説明に使う */
const words = a => [a.body ? a.body + 'いからだ' : '', a.head && a.head !== 'なし' ? a.head : ''].filter(Boolean).join('、');
/* 2つの姿のちがい（設定の名前と、前後の値） */
const gap = (a, b) => Object.keys(SPEC).filter(k => (a[SPEC[k].k] || '') !== (b[SPEC[k].k] || '')).map(k => [k, a[SPEC[k].k] || '', b[SPEC[k].k] || '']);
G.ROBO = { COL, RAW, LAMP, SPEC, FILES, KEYS, DEF, file, look, key, check, draw, svg, words, gap, shade, star, heart };
})(typeof window === 'undefined' ? globalThis : window);
