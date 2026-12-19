/* ロボットの3D。姿（ROBO.look の結果）から部品を組み立てる。同じ形は使い回す */
(function (G) {
'use strict';
const T = G.THREE, { Kit } = G.KIT, { C } = G.ST, RO = G.ROBO, EYE = '#aef7dd', DK = '#3c474a', SK = '#77837f', Y = { body: 0.154, neck: 0.244, head: 0.340, top: 0.424, arm: 0.2 };
const GREY = { on: 0 }, col = h => (GREY.on ? '#b7b3a4' : h), V = (x, y, z) => new T.Vector3(x, y, z);
class K2 extends Kit { raw(g, hex, bin, ...r) { return super.raw(g, hex && bin !== 'label' ? col(hex) : hex, GREY.on && bin !== 'label' ? 'matte' : bin, ...r); } }
/* ---- 部品 ---- */
const P = {
  foot(k, v) {
    if (v === '車輪') { for (const q of [-1, 1]) { k.cyl(0.048, 0.036, q * 0.088, 0.048, 0, '#2b3537', { ax: 'x', seg: 20, c: 0.008 }); k.cyl(0.022, 0.04, q * 0.088, 0.048, 0, C.steel, { ax: 'x', seg: 12, bin: 'metal', c: 0.003 }); } k.box(0.15, 0.03, 0.06, 0, 0.062, 0, DK); k.cyl(0.02, 0.02, 0, 0.02, -0.06, DK, { ax: 'x', seg: 10 }); }
    if (v === '足') for (const q of [-1, 1]) { k.cyl(0.018, 0.06, q * 0.052, 0.055, 0, SK, { seg: 10, c: 0 }); k.box(0.078, 0.042, 0.115, q * 0.052, 0.021, 0.014, DK, { c: 0.014 }); }
    if (v === 'キャタピラ') { for (const q of [-1, 1]) { k.ext([[-0.085, 0.034], [-0.06, 0.004], [0.06, 0.004], [0.085, 0.034], [0.06, 0.07], [-0.06, 0.07]], 0.062, q * 0.082, 0, 0, '#2b3537', { ry: Math.PI / 2, c: 0.006 }); for (const z of [-0.05, 0, 0.05]) k.cyl(0.018, 0.008, q * 0.116, 0.036, z, C.steel, { ax: 'x', seg: 10, bin: 'metal', c: 0 }); } k.box(0.12, 0.03, 0.08, 0, 0.06, 0, DK); }
    if (v === 'ばね') { const L = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 7; L.push([Math.cos(a) * 0.044, 0.014 + i / 30 * 0.056, Math.sin(a) * 0.044]); } k.pipe(L, 0.0065, C.steel, { n: 60, seg: 6, bin: 'metal' }); k.cyl(0.062, 0.014, 0, 0.007, 0, DK, { seg: 20 }); }
  },
  body(k, v, two) {
    const y = Y.body, one = (h, x, w) => { k.box(w, 0.162, 0.152, x, y, 0, h, { c: 0.024 }); k.box(w + 0.004, 0.022, 0.156, x, y - 0.06, 0, RO.shade(h, -0.2), { c: 0.004 }); }; if (two) { one(RO.COL[two[0]] || RO.RAW, -0.0535, 0.103); one(RO.COL[two[1]] || RO.RAW, 0.0535, 0.103); } else one(RO.COL[v] || RO.RAW, 0, 0.21); k.cyl(0.026, 0.04, 0, Y.neck, 0, SK, { seg: 12, c: 0 }); k.box(0.066, 0.034, 0.006, -0.038, y + 0.034, 0.077, '#fbfaf3', { c: 0, bin: 'matte' }); k.box(0.042, 0.007, 0.003, -0.038, y + 0.034, 0.0812, '#53635b', { c: 0, bin: 'matte' });
  },
  lamp(k, v) { k.cyl(0.022, 0.008, 0.052, Y.body + 0.032, 0.077, '#2b3537', { ax: 'z', seg: 16, c: 0 }); const h = RO.LAMP[v]; k.cyl(0.0165, 0.012, 0.052, Y.body + 0.032, 0.079, h || '#6d7a76', { ax: 'z', seg: 14, c: 0.003, bin: h ? 'glow' : 'satin' }); },
  skull(k, v, two) { const y = Y.head, one = (h, x, w) => { k.box(w, 0.168, 0.168, x, y, 0, h, { c: 0.028 }); }; if (two) { one(RO.COL[two[0]] || RO.RAW, -0.0595, 0.115); one(RO.COL[two[1]] || RO.RAW, 0.0595, 0.115); } else one(RO.COL[v] || RO.RAW, 0, 0.235); k.box(0.186, 0.108, 0.012, 0, y - 0.002, 0.082, '#17251f', { c: 0.004 }); for (const q of [-1, 1]) k.cyl(0.03, 0.022, q * 0.126, y, 0, '#8d9793', { ax: 'x', seg: 14, c: 0.004 }); },
  eye(k, v, ng) {
    const y = Y.head + 0.014, z = 0.0895; for (const x of [-0.042, 0.042]) { if (ng) { for (const r of [-1, 1]) k.box(0.05, 0.0105, 0.004, x, y, z, '#ff7b6e', { rz: r * Math.PI / 4, c: 0, bin: 'glow' }); continue; } if (v === 'まる') k.cyl(0.0175, 0.004, x, y, z, EYE, { ax: 'z', seg: 16, c: 0, bin: 'glow' }); if (v === 'しかく') k.box(0.033, 0.033, 0.004, x, y, z, EYE, { c: 0, bin: 'glow' }); if (v === 'ほそめ') k.pipe([[x - 0.019, y - 0.008, z], [x - 0.009, y + 0.008, z], [x + 0.009, y + 0.008, z], [x + 0.019, y - 0.008, z]], 0.0055, EYE, { bin: 'glow', n: 8, seg: 5 }); if (v === 'ほし') { const s = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.0115 : 0.0255; s.push([Math.cos(a) * r, Math.sin(a) * r]); } k.ext(s, 0.004, x, y, z, EYE, { c: 0, bin: 'glow' }); } if (v === 'ハート') k.ext([[0, -0.021], [0.021, 0.002], [0.02, 0.014], [0.011, 0.019], [0, 0.009], [-0.011, 0.019], [-0.02, 0.014], [-0.021, 0.002]], 0.004, x, y, z, '#ff9fb4', { c: 0, bin: 'glow' }); }
  },
  mouth(k, v) { const y = Y.head - 0.024, z = 0.0895; if (v === 'にっこり') k.pipe([[-0.024, y + 0.004, z], [-0.011, y - 0.009, z], [0.011, y - 0.009, z], [0.024, y + 0.004, z]], 0.005, EYE, { bin: 'glow', n: 8, seg: 5 }); if (v === 'まっすぐ') k.box(0.046, 0.0095, 0.004, 0, y - 0.004, z, EYE, { c: 0, bin: 'glow' }); if (v === 'おー') { k.cyl(0.0135, 0.004, 0, y - 0.004, z, EYE, { ax: 'z', seg: 14, c: 0, bin: 'glow' }); k.cyl(0.006, 0.005, 0, y - 0.004, z + 0.0005, '#17251f', { ax: 'z', seg: 10, c: 0 }); } },
  head(k, v) {
    const y = Y.top; if (v === 'アンテナ') { k.cyl(0.006, 0.066, 0, y + 0.03, 0, '#8d9793', { seg: 8, c: 0 }); k.rev([[0, -0.021], [0.015, -0.015], [0.021, 0], [0.015, 0.015], [0, 0.021]], 0, y + 0.074, 0, C.orange, { seg: 14 }); }
    if (v === 'ぼうし') { k.rev([[0.115, -0.004], [0.112, 0.03], [0.09, 0.07], [0.05, 0.092], [0, 0.098]], 0, y, 0, C.yellow, { seg: 22 }); k.rev([[0.11, -0.012], [0.136, -0.01], [0.136, 0.002], [0.11, 0.006]], 0, y, 0.008, '#e0ad0c', { seg: 24 }); k.box(0.022, 0.016, 0.17, 0, y + 0.088, 0, '#fbe07a', { c: 0.006 }); }
    if (v === 'リボン') { for (const q of [-1, 1]) k.ext([[0, 0], [q * 0.075, 0.042], [q * 0.075, -0.036]].slice(0, 3)[1][0] > 0 ? [[0, 0], [0.075, -0.036], [0.075, 0.042]] : [[0, 0], [-0.075, 0.042], [-0.075, -0.036]], 0.04, 0, y + 0.022, 0.02, '#e0457b', { c: 0.006 }); k.cyl(0.02, 0.048, 0, y + 0.022, 0.02, '#b92f61', { ax: 'z', seg: 14 }); }
    if (v === 'かんむり') { k.rev([[0.082, 0], [0.086, 0.004], [0.086, 0.03], [0.08, 0.034]], 0, y - 0.004, 0, '#f2b91f', { seg: 20, bin: 'metal' }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; k.cyl(0.022, 0.046, Math.cos(a) * 0.072, y + 0.045, Math.sin(a) * 0.072, '#f2b91f', { r2: 0.003, seg: 8, c: 0 }); k.cyl(0.007, 0.01, Math.cos(a) * 0.072, y + 0.072, Math.sin(a) * 0.072, i % 2 ? C.red : '#2f74d8', { seg: 8, c: 0.003 }); } }
    if (v === 'プロペラ') { k.cyl(0.007, 0.046, 0, y + 0.02, 0, '#8d9793', { seg: 8, c: 0 }); P.prop(k, y + 0.046); }
  },
  prop(k, y) { for (const q of [-1, 1]) k.box(0.1, 0.006, 0.028, q * 0.053, y, 0, C.blue, { rx: q * 0.25, c: 0.002 }); k.cyl(0.013, 0.018, 0, y, 0, '#17251f', { seg: 10 }); },
  /* 腕：肩が原点で、下へのびる */
  arm(k, v, q) {
    k.cyl(0.02, 0.03, q * 0.008, 0, 0, '#8d9793', { ax: 'x', seg: 12 }); k.cyl(0.0125, 0.078, q * 0.018, -0.042, 0, SK, { seg: 8, c: 0 }); const y = -0.088, x = q * 0.018; if (v === 'はた' && q < 0) v = 'まる';
    if (v === 'まる' || v === 'はた') k.rev([[0, -0.026], [0.019, -0.018], [0.026, 0], [0.019, 0.018], [0, 0.026]], x, y, 0, '#f6f3e9', { seg: 12 }); if (v === 'ハサミ') for (const s of [-1, 1]) k.pipe([[x, y + 0.012, 0], [x + s * 0.026, y - 0.008, 0.004], [x + s * 0.022, y - 0.036, 0.008], [x + s * 0.007, y - 0.046, 0.01]], 0.0085, C.orange, { n: 10, seg: 6 }); if (v === 'ドリル') { k.cyl(0.026, 0.02, x, y + 0.004, 0, C.orange, { seg: 14 }); k.rev([[0, -0.066], [0.006, -0.054], [0.013, -0.036], [0.018, -0.02], [0.023, 0]], x, y - 0.004, 0, C.steel, { seg: 12, bin: 'metal' }); } if (v === 'ブラシ') { k.box(0.062, 0.02, 0.04, x, y, 0, C.wood, { c: 0.005, bin: 'matte' }); k.box(0.056, 0.03, 0.034, x, y - 0.024, 0, C.blue, { c: 0.002, bin: 'matte' }); }
    if (v === 'はた') { k.cyl(0.005, 0.2, x, y - 0.07, 0.016, '#8d9793', { seg: 7, c: 0 }); k.ext([[0, 0], [0.085, 0], [0.066, -0.026], [0.085, -0.052], [0, -0.052]], 0.005, x + 0.003, y - 0.112, 0.016, C.red, { c: 0, bin: 'matte', rx: 0 }); }
  }
};
/* 腕の構え：はたは上げる */
const pose = (v, q) => (v === 'はた' && q > 0 ? -2.75 * -1 : q * 0.3);
const cache = new Map(), get = (A, id, f) => { const n = (GREY.on ? 'g/' : '') + id; if (!cache.has(n)) { const k = new K2(A); f(k); cache.set(n, k.build()); } return cache.get(n).clone(); };
const arms = a => (a.has && a.has['parts.txt'] && a.hand ? a.hand : ''), feet = a => (a.has && a.has['parts.txt'] && a.foot ? a.foot : ''), lift = a => (feet(a) ? 0 : -0.07);
/* 棚に並べる小さなロボット：動かないので、1つにまとめる */
function mini(A, a, grey) {
  GREY.on = grey ? 1 : 0; const ng = a.bad && a.bad.length, g = get(A, 'mini/' + RO.key(a), k => { k.push(0, lift(a), 0); P.foot(k, feet(a)); P.body(k, a.body, (a.x || {}).body); if (a.has && a.has['color.txt']) P.lamp(k, a.lamp); P.skull(k, a.body, (a.x || {}).body); if (ng) P.eye(k, '', 1); else if (a.has && a.has['face.txt']) { P.eye(k, a.eye); P.mouth(k, a.mouth); } if (a.has && a.has['parts.txt']) P.head(k, a.head); const h = arms(a); if (h) for (const q of [-1, 1]) { k.push(q * 0.118, Y.arm, 0, 0, 0, pose(h, q)); P.arm(k, h, q); k.pop(); } k.pop(); }); GREY.on = 0; return g;
}
/* 机の上のロボット：部品ごとに分けて、動かす */
class Bot {
  constructor(A) { this.A = A; this.g = new T.Group(); this.r = new T.Group(); this.g.add(this.r); this.u = new T.Group(); this.hd = new T.Group(); this.hd.position.y = Y.neck; this.r.add(this.u); this.u.add(this.hd); this.p = {}; this.pop = {}; this.t = Math.random() * 9; this.k = null; this.vis = 1; this.s = 1; }
  /* 姿を変える。変わった部品は、はずむ */
  set(a, quiet) {
    const A = this.A, two = (a.x || {}).body, ng = a.bad && a.bad.length ? 1 : 0, h = arms(a), want = { foot: feet(a), body: 'b' + a.body + (two || ''), lamp: a.has && a.has['color.txt'] ? 'l' + a.lamp : '', skull: 's' + a.body + (two || ''), eye: ng ? 'ng' : a.has && a.has['face.txt'] ? a.eye || '' : '', mouth: !ng && a.has && a.has['face.txt'] ? a.mouth || '' : '', head: a.has && a.has['parts.txt'] ? a.head || '' : '', armL: h, armR: h }; const ch = [];
    for (const n in want) { const q = this.p[n]; if (q && q.k === want[n]) continue; if (q) q.g.parent.remove(q.g); const v = want[n]; let g = new T.Group(); if (v) { if (n === 'foot') g = get(A, 'foot/' + v, k => P.foot(k, v)); if (n === 'body') g = get(A, 'body/' + v, k => P.body(k, a.body, two)); if (n === 'lamp') g = get(A, 'lamp/' + v, k => P.lamp(k, a.lamp)); const dn = f => k => { k.push(0, -Y.neck, 0); f(k); k.pop(); }; if (n === 'skull') g = get(A, 'skull/' + v, dn(k => P.skull(k, a.body, two))); if (n === 'eye') g = get(A, 'eye/' + v, dn(k => P.eye(k, a.eye, ng))); if (n === 'mouth') g = get(A, 'mouth/' + v, dn(k => P.mouth(k, v))); if (n === 'head') { g = get(A, 'head/' + v, dn(k => P.head(k, v))); } if (n === 'armL' || n === 'armR') g = get(A, n + '/' + v, k => P.arm(k, v, n === 'armR' ? 1 : -1)); }
      const o = new T.Group(); o.add(g); if (n === 'armL' || n === 'armR') o.position.set(n === 'armR' ? 0.118 : -0.118, Y.arm, 0); (n === 'foot' ? this.r : ['skull', 'eye', 'mouth', 'head'].includes(n) ? this.hd : this.u).add(o); this.p[n] = { k: v, g: o }; ch.push(n); if (!quiet) this.pop[n] = 0.5; }
    this.a = a; this.ng = ng; this.hand = h; this.off = lift(a); return ch;
  }
  show(v) { this.vis = v ? 1 : 0; }
  tick(dt) {
    this.s += (this.vis - this.s) * (1 - Math.exp(-dt * 10)); this.g.visible = this.s > 0.02; if (!this.g.visible) return; this.g.scale.setScalar(Math.max(0.001, this.s)); const t = this.t += dt, a = this.a || {}, mv = this.ng ? 'NG' : a.has && a.has['move.txt'] ? a.move : '', u = t % 3.2, R = this.r, U = this.u, hd = this.hd; let y = this.off, ry = 0, rx = 0, hx = 0, hz = Math.sin(t * 0.9) * 0.03, w = 0, rz = 0;
    if (mv === '手をふる') w = u < 1.9 ? Math.sin(Math.min(1, u * 3) * Math.PI / 2) * Math.min(1, (1.9 - u) * 4) : 0; if (mv === 'ジャンプ') { const q = u % 1.05; if (u < 2.1) y += Math.max(0, Math.sin(q / 1.05 * Math.PI)) * 0.085; } if (mv === 'くるくる') { const q = Math.min(1, u / 1.3); ry = (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2) * Math.PI * 2; } if (mv === 'おじぎ') rx = u < 1.7 ? Math.sin(u / 1.7 * Math.PI) ** 2 * 0.5 : 0; if (mv === 'うなずく') hx = u < 1.5 ? Math.abs(Math.sin(u / 1.5 * Math.PI * 2)) * 0.28 : 0; if (mv === 'NG') { rz = 0.12 + Math.sin(t * 23) * 0.012; hz = 0.16; hx = 0.15; }
    R.position.y = y; R.rotation.set(0, ry, rz); U.rotation.x = rx; hd.rotation.set(hx, 0, hz); for (const n of ['armL', 'armR']) { const q = n === 'armR' ? 1 : -1, g = this.p[n] && this.p[n].g; if (!g) continue; const b = pose(this.hand, q); g.rotation.z = q > 0 && w ? b + (2.5 - b + Math.sin(t * 9) * 0.32) * w : b + Math.sin(t * 1.3 + q) * 0.035; g.rotation.x = mv === 'ジャンプ' ? 0 : rx * 0.4; }
    const bl = (t % 4.1) < 0.12 && !this.ng ? 0.12 : 1; if (this.p.eye) { this.p.eye.g.scale.y = bl; this.p.eye.g.position.y = (1 - bl) * (Y.head - Y.neck + 0.014); } if (this.p.head && a.head === 'プロペラ') this.p.head.g.rotation.y = t * 3;
    for (const n in this.pop) { const v = this.pop[n] -= dt, g = n === 'body' ? this.u : n === 'skull' ? this.hd : this.p[n].g, z = n === 'body' ? 0.12 : n === 'skull' ? 0.1 : 0.3; if (v <= 0) { delete this.pop[n]; g.scale.setScalar(1); } else if (n !== 'eye' && n !== 'mouth' && n !== 'lamp') g.scale.setScalar(1 + Math.sin(v / 0.5 * Math.PI) * z); }
  }
}
G.ROBO3 = { mini, Bot, Y, lift };
})(window);
