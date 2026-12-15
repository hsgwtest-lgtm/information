// アプリの中身を、画面なしで自動検証する。  node plc-lab/tools/check.mjs
//   ・全課題：模範解答で合格し、解く前の回路では不合格になる
//   ・見本の回路：エラーなく読み込め、60秒動かしてもロボットや実習機がぶつからない
//   ・保存の形：回路を文字にして戻しても、同じ回路になる
//   ・オフライン：index.html が読むファイルが、すべて sw.js の一覧にある
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of ['plc', 'io', 'plant', 'sim', 'programs', 'terms1', 'terms2', 'terms3']) vm.runInThisContext(read(`js/${f}.js`), { filename: f });
const { PLC, SIM, TERMS, SAMPLES } = globalThis;
let bad = 0;
const ng = (...a) => { bad++; console.log('NG', ...a); };

let n = 0;
for (const t of TERMS) {
  for (const m of t.m) {
    n++;
    const r = SIM.judge(m, PLC.fromIL(m.ans));
    if (!r.pass) ng(`課題 ${m.id} の模範解答が不合格`, JSON.stringify(r.errs), r.tests.map((x) => `${x.name}:${x.msg || ''}`).join(' / '));
    if (m.tpl && SIM.judge(m, PLC.fromIL(m.tpl)).pass) ng(`課題 ${m.id} が、解く前の回路で合格する`);
  }
  for (const b of t.b) if (b[0] === 'demo' && PLC.check(PLC.fromIL(b[1].il)).some((e) => e.level === 'error')) ng(`Term ${t.n} の図のラダーにエラー`);
}

for (const s of SAMPLES) {
  const sim = new SIM.Sim({ plant: s.plant });
  if (sim.load(PLC.fromIL(s.il)).length) { ng(`見本「${s.name}」を読み込めない`); continue; }
  sim.run(300); sim.press('X0', 200); sim.run(60000);
  const p = sim.plant;
  if (p.pp.crashes || p.pp.drops || p.rb.err) ng(`見本「${s.name}」で設備の異常`, p.pp.crashes, p.pp.drops, p.rb.err);
}

const canon = (p) => JSON.stringify(p.rungs.map((r) => [r.note || '', r.head || '', r.rows.map((w) => [w.cells.map((c) => c && [c.t, c.d || null, c.a || null, c.b || null]), w.out && [w.out.op, w.out.a || null, w.out.k || null], w.v])]));
for (const il of [...SAMPLES.map((s) => s.il), ...TERMS.flatMap((t) => t.m.flatMap((m) => [m.ans, m.tpl].filter(Boolean)))]) {
  const p = PLC.fromIL(il);
  if (canon(PLC.unpack(PLC.pack(p))) !== canon(p)) ng('保存して戻すと回路が変わる', il.slice(0, 60));
}

const list = new Set([...read('sw.js').matchAll(/^ {2}'\.\/([^']*)',$/gm)].map((m) => m[1]));
const need = [...read('index.html').matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]).concat([...read('fonts/font.css').matchAll(/url\(\.\/([^)]+)\)/g)].map((m) => 'fonts/' + m[1]));
for (const f of need) if (!list.has(f)) ng(`sw.js の一覧にない: ${f}`);
for (const f of list) if (f && !fs.existsSync(path.join(root, f))) ng(`一覧にあるファイルがない: ${f}`);

console.log(`${TERMS.length}ターム・${n}課題・見本${SAMPLES.length}本・オフライン用${list.size}ファイル：${bad ? bad + '件の問題' : '問題なし'}`);
process.exit(bad ? 1 : 0);
