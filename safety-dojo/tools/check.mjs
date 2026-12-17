// アプリの中身を、画面なしで自動検証する。  node safety-dojo/tools/check.mjs
//   ・数値：最小すきま、安全距離、PLr、見積り表、力の式が、元の資料の値や手計算と合う
//   ・体感機：対策ごとの結果が、教材の説明どおりになる
//   ・教材：模範解答で合格し、はじめの設定では合格しない。問題の答えの番号が正しい
//   ・アセス表：質問の対策の候補、点検のきまり、見本、Excelの形
//   ・オフライン：index.html が読むファイルが、すべて sw.js の一覧にある
//   ・QRコード：別の作り方・読み取りで確かめた並びと同じものができる
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
globalThis.window = globalThis;
for (const f of ['sim', 'terms1', 'terms2', 'terms3', 'ra-data', 'xlsx', 'qr']) vm.runInThisContext(read(`js/${f}.js`), { filename: f });
const { SIM: S, TERMS, BAD, HUNT, RAD: R, XLSX } = globalThis;
let bad = 0, n = 0; const ok = (c, ...a) => { n++; if (!c) { bad++; console.log('NG', ...a); } };

/* ---- 数値 ---- */
const GAP = { body: 500, head: 300, leg: 180, foot: 120, toe: 50, arm: 120, hand: 100, finger: 25 };                // JIS B 9711（厚生労働省の資料）
for (const k in GAP) ok(Math.round(S.GAP[k][1] * 1000) === GAP[k], '最小すきま', k);
for (const [T, d, want] of [[0.15, 30, 428], [0.25, 30, 528], [0.2, 30, 500], [0.1, 14, 200], [0.03, 14, 100], [0.3, 14, 500], [0.3, 40, 688]]) ok(Math.abs(S.dist(T, d).S - want) < 0.5, '安全距離', T, d, S.dist(T, d).S, want);
for (const [k, f, m] of [['head', 130, 0], ['chest', 140, 2], ['belly', 110, 2], ['arm', 160, 2], ['hand', 140, 2]]) ok(S.BODY[k][1] === f && S.BODY[k][4] === m, '力の目安', k);
{ const mu = 1 / (1 / 40 + 1 / 11), v = 280 / Math.sqrt(mu * 25000); ok(Math.abs(S.contact({ part: 'chest', v: 0.5, M: 20 }).vmax - v) < 1e-9, '胸に当たるときの速さ'); }
const MX = [[5, 5, 4, 3], [5, 4, 3, 2], [4, 3, 2, 1], [4, 3, 1, 1]];                                                  // 指針の解釈通達 別添4 の例1
for (let p = 0; p < 4; p++) for (let s = 0; s < 4; s++) { ok(R.risk({ m: 'mhlw' }, s, p).v === String(MX[p][s]), '見積り表', s, p); const t = [30, 20, 7, 2][s] + [20, 15, 7, 2][p]; ok(R.risk({ m: 'mhlwn' }, s, p).l === (t >= 30 ? 'hi' : t >= 10 ? 'md' : 'lo'), '点数', s, p); }
ok(/PLR = \{ 111: 'a', 112: 'b', 121: 'b', 122: 'c', 211: 'c', 212: 'd', 221: 'd', 222: 'e' \}/.test(read('js/figs.js')), 'PLr の図');

/* ---- 体感機 ---- */
const F = { fence: 1 }, hit = (p) => !!S.cell(p).hit;
for (const [w, p] of [[1, { sc: 'A' }], [1, { sc: 'A', sign: 1, edu: 1 }], [1, { sc: 'A', v: 0.21 }], [0, { sc: 'A', ...F }], [0, { sc: 'A', scan: 1 }], [1, { sc: 'B' }], [1, { sc: 'B', sign: 1, edu: 1 }], [1, { sc: 'B', ...F, door: 'plain' }], [1, { sc: 'B', ...F, door: 'cheat' }], [1, { sc: 'B', ...F, door: 'sw', reset: 'auto' }], [0, { sc: 'B', ...F, door: 'sw', reset: 'man' }], [0, { sc: 'B', ...F, door: 'sw', out: 1 }], [1, { sc: 'C', ...F, door: 'sw' }], [0, { sc: 'C', ...F, door: 'sw', lock: 1 }], [0, { sc: 'C', ...F, door: 'sw', scan: 1 }], [1, { sc: 'D' }], [0, { sc: 'D', v: 0.21, en: 1 }]]) ok(hit(p) === !!w, 'ロボットセル', JSON.stringify(p), '当たる＝' + hit(p));
for (let s = 0.12; s <= 0.8; s += 0.02) for (const T of [0.06, 0.15, 0.2, 0.3, 0.4]) for (const d of [14, 30, 40]) { const r = S.curtain({ S: s, T, d }), q = S.dist(T, d).S / 1000; if (s >= q) ok(r.race, '光カーテン：計算の距離で間に合わない', s.toFixed(2), T, d, q); }
for (const k in S.GAP) { ok(S.gap({ part: k, gap: S.GAP[k][1] }).safe, 'すき間', k); ok(!!S.gap({ part: k, gap: S.GAP[k][1] * 0.6 }).hit, 'すき間（せまい）', k); }
for (const [w, p] of [[1, {}], [1, { say: 1 }], [0, { lim: 1 }], [1, { spd: 1 }], [1, { hold: 1 }], [0, { spd: 1, hold: 1 }]]) ok(!!S.ai(p).hit === !!w, 'AIの研究机', JSON.stringify(p));
const play = (m, A) => { for (const a of A) { m.act(a); for (let i = 0; i < 60; i++) m.step(1 / 60); } return m; };
{ const E = (A) => play(new S.Energy(), A), good = ['stop', 'pin', 'pw', 'air', 'lk', 'ex', 'try', 'work']; let m = E(good); ok(m.done && m.tried && !m.near && !m.acc, '安全に入る手順'); for (const skip of ['pin', 'pw', 'air', 'lk', 'ex']) { m = E(good.filter((a) => a !== skip)); ok(m.acc || m.near, '手順をぬくと、けがかヒヤリになる', skip); } ok(E(['work']).acc, 'いきなり作業'); }
{ const C = (a, A) => play(new S.Circuit(a), A); ok(C('one', ['go', 'w1', 'es']).bad, '接点1つ'); ok(!C('two', ['go', 'w1', 'es']).on, '接点2つ'); ok(C('two', ['go', 'w1', 'es', 'es', 'go', 'w2', 'es']).bad, '接点2つとも'); ok(C('mon', ['go', 'w1', 'es', 'es', 'go']).found, '見張り'); ok(!C('one', ['go', 'es', 'es']).on, '戻しただけで動かない'); }

/* ---- 教材 ---- */
const RUN = { cell: S.cell, gap: S.gap, curtain: S.curtain, contact: S.contact, ai: S.ai }, DEF = { cell: { sc: 'A', fence: 0, door: 'none', reset: 'man' }, curtain: { S: 0.3, T: 0.2, d: 30 }, gap: { part: 'hand', gap: 0.05 }, contact: { part: 'hand', v: 0.5, M: 12, pad: 0, clamp: 0, lim: 120 }, ai: {} }, good = (id, r) => (id === 'cell' || id === 'ai' ? !r.hit : r.safe);
const judge = (t, extra) => { const [id, p, o] = t, q = { ...DEF[id], ...p, ...extra }, all = (o.multi || [{}]).map((m) => { const x = { ...q, ...m }; return [x, RUN[id](x)]; }), f = all.find(([, r]) => !good(id, r)), [x, r] = f || all[all.length - 1]; return o.ok(r, x, !f, all) === true; };
let steps = 0, tasks = 0; ok(TERMS.length === 15 && TERMS.every((t, i) => t.n === i + 1), '15章');
for (const t of TERMS) { ok(t.steps[t.steps.length - 1].sum, t.n, '最後はまとめ'); t.steps.forEach((s, i) => {
  steps++; const at = `${t.n}-${i + 1}`; if (s.q) { tasks++; ok(s.a.length >= 3 && s.a[s.c] && s.w && new Set(s.a).size === s.a.length, at, '問題の形'); } else ok(s.h || s.sum, at, '見出し');
  if (s.try) { tasks++; ok(!judge(s.try, {}), at, 'はじめの設定で合格する'); ok(judge(s.try, s.try[2].ans), at, '模範解答で合格しない'); ok(s.try[2].hint, at, 'ヒント'); }
  if (s.live && s.live[2].ans) { tasks++; const [id, p, o] = s.live, m = id === 'energy' ? new S.Energy() : new S.Circuit(p.arch); let last = null; o.ans.forEach((a, k) => { ok(!(o.noact || []).includes(a), at, '使えないボタンが答えにある', a); play(m, [a]); last = o.ok(m, p, a); ok(last === true ? k === o.ans.length - 1 : true, at, '途中で合格する', a); }); ok(last === true, at, '手順で合格しない'); }
  if (s.est) { tasks++; ok(s.est.s.length && s.est.p.length, at, '見積り'); } }); }
const PN = ['極めて高い', '比較的高い', '可能性あり', 'ほとんどない'], SN = ['致命的', '重大', '中程度', '軽度']; BAD.forEach((r, i) => { for (const q of [r.b, r.a]) ok(MX[PN.indexOf(q[1])][SN.indexOf(q[0])] === q[2], 'だめな表の数字', i + 1, q.join()); }); ok(BAD.filter((r) => r.x).length === 4 && BAD.length === 6, 'だめな表は4行'); ok(HUNT.length === 7, '探す所は7つ');

/* ---- アセス表 ---- */
for (const id in R.Q) { const q = R.Q[id]; ok(q.act.length >= 2, id, '対策が2つ以上'); ok(Math.min(...q.act.map((a) => a[0])) <= 2, id, '上の段の対策がある'); ok(/[かき]$|とき$/.test(q.when) && /ので$/.test(q.why), id, '文の形', q.when, q.why); ok(/か。(（.+）)?$/.test(q.q), id, '質問の形'); ok(new Set(q.act.map((a) => a[1])).size === q.act.length, id, '同じ対策がある'); }
{ const r = R.blank({ m: 'b11' }), w = R.rowOf('a1'), has = (t) => R.lintRow(r, w).some((e) => e.t.includes(t)); r.rows.push(w); ok(has('対策前の見積り'), '点検：未見積り'); Object.assign(w, { s: 1, p: 1 }); ok(has('対策が、まだ'), '点検：対策なし'); w.act = [{ l: 2, t: '柵', who: 'A', due: '1月', ok: 0 }]; ok(has('対策後の見積り'), '点検：対策後'); Object.assign(w, { s2: 3, p2: 3 }); ok(has('ひどさが下がって'), '点検：柵でひどさ'); w.act[0].l = 1; ok(!has('ひどさが下がって'), '点検：本質ならよい'); Object.assign(w, { s2: 1, p2: 2 }); w.act = [{ l: 3, t: '表示', who: 'A', due: '1月', ok: 0 }]; ok(has('表示・教育・保護具だけ'), '点検：表示だけ'); ok(has('残ったリスク'), '点検：伝え方'); w.act = []; ok(has('対策がないのに'), '点検：対策なしで下がる'); }
for (const s of R.SAMPLE) { const r = s.f(), L = R.lint(r); ok(!L.some((e) => e.k === 'bad'), '見本に、見直しの指摘がある', s.t, L.filter((e) => e.k === 'bad').map((e) => e.n + e.t).join()); ok(r.rows.every((w) => r.ans[w.q] === 'y') && Object.keys(r.ans).filter((k) => r.ans[k] === 'y').length === r.rows.length, '見本の答えと行', s.t); }
{ const r = R.SAMPLE[1].f(); r.rows.forEach((w) => { w.s2 = null; }); const g = R.gather(R.lint(r)), q = g.filter((e) => e.t.includes('対策後の見積り')); ok(q.length === 1 && q[0].ns.length === r.rows.length, '同じ指摘をまとめる'); }
{ const b = Buffer.concat(XLSX.book([{ n: 'a', w: [10], r: [[['あ&<', 'c']], [[3, 'm']]] }]).map((x) => Buffer.from(x))); ok(b.readUInt32LE(0) === 0x04034b50 && b.readUInt32LE(b.length - 22) === 0x06054b50, 'Excelの形'); }

/* ---- QRコード ---- */
for (const [t, n, h] of [['https://hsgwtest-lgtm.github.io/information/safety-dojo/', 33, 'c5f7ddd364eca2b4'], ['x'.repeat(200), 57, 'c8294f9a437b1546']]) { const M = globalThis.QR.matrix(t); ok(M.length === n && crypto.createHash('sha256').update(M.map((r) => r.join('')).join('')).digest('hex').startsWith(h), 'QRコード', t.slice(0, 20)); }
ok(globalThis.QR.matrix('a'.repeat(213)) && globalThis.QR.matrix('a'.repeat(214)) === null && globalThis.QR.svg('a'.repeat(214)) === '', 'QRコードの長さの上限');

/* ---- オフライン ---- */
const html = read('index.html'), sw = read('sw.js'), list = [...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).filter((f) => f !== 'version.js' || true);
for (const m of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) ok(list.includes(m[1]), 'sw.js の一覧にない', m[1]); for (const f of list) ok(fs.existsSync(path.join(root, f)), 'ファイルがない', f); for (const f of fs.readdirSync(path.join(root, 'js'))) ok(list.includes('js/' + f), 'sw.js の一覧にない', f);
console.log(bad ? `問題 ${bad} 件` : `問題なし：${n}項目（${TERMS.length}章 ${steps}画面 ${tasks}課題、質問 ${Object.keys(R.Q).length}問、オフライン ${list.length}ファイル）`); process.exit(bad ? 1 : 0);
