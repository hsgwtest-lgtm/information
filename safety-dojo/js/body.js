/* ダミー人形とロボットの見た目。骨の位置は sim.js が決め、ここでは部品を骨に沿って置くだけ */
(function (G) {
'use strict';
const { T, lin, MAT, Kit, bone, green } = G.KIT, S = G.SIM;
const HIT = new T.MeshLambertMaterial({ color: lin('#ff4b00'), emissive: lin('#c22a00'), emissiveIntensity: 0.55 });
const C = { suit: '#2459c4', suit2: '#1d4699', skin: '#f3e6cf', helm: '#ffffff', shoe: '#26272b', glove: '#f7f7f2', belt: '#26272b', dark: '#33363c', mid: '#5a5f67', light: '#e9ebea', steel: '#aab1b6', or: '#f6aa00' };

class Dummy {
  constructor(A, o) {
    o = o || {}; const K = () => new Kit(A), g = this.g = new T.Group(), c = Object.assign({}, C, o); this.parts = []; let k;
    const put = k => { const m = k.build(); g.add(m); this.parts.push(m); return m; };
    k = K(); k.box(0.27, 0.2, 0.17, 0, 0.0, 0, c.suit2, { c: 0.035 }).box(0.285, 0.05, 0.185, 0, 0.105, 0, c.belt, { c: 0.012 }); k.ext([[-0.135, 0.12], [0.135, 0.12], [0.2, 0.42], [0.155, 0.5], [-0.155, 0.5], [-0.2, 0.42]], 0.19, 0, 0, 0, c.suit, { c: 0.03 }); k.cyl(0.05, 0.1, 0, 0.53, 0, c.skin, { seg: 8 }); k.box(0.012, 0.36, 0.01, 0, 0.3, 0.095, c.suit2, { c: 0 }); k.box(0.085, 0.07, 0.012, 0.09, 0.39, 0.095, c.suit2, { c: 0.004 }); k.label(0.07, 0.07, 0.09, 0.4, 0.103, green(), { dpm: 900 }); put(k);
    k = K(); k.ball(0.107, 0, 0.145, 0.004, c.skin, { d: 1 }); k.box(0.05, 0.02, 0.02, 0, 0.1, 0.1, '#c9b99a', { c: 0.004 });
    for (const s of [1, -1]) k.label(0.085, 0.085, s * 0.1065, 0.15, 0, (q, w) => { q.beginPath(); q.arc(w / 2, w / 2, w * 0.48, 0, 7); q.fillStyle = '#000'; q.fill(); q.fillStyle = '#ffd400'; for (const a of [0, Math.PI]) { q.beginPath(); q.moveTo(w / 2, w / 2); q.arc(w / 2, w / 2, w * 0.42, a, a + Math.PI / 2); q.fill(); } }, { ry: s * Math.PI / 2, dpm: 700 });
    if (!o.nohelm) { k.rev([[0.132, 0.185], [0.136, 0.2], [0.126, 0.25], [0.096, 0.293], [0.05, 0.315], [0, 0.32]], 0, 0, 0, c.helm, { seg: 12 }); k.box(0.17, 0.014, 0.1, 0, 0.19, 0.12, c.helm, { c: 0.005 }); k.box(0.03, 0.02, 0.2, 0, 0.313, 0, c.helm, { c: 0.006 }); k.label(0.06, 0.06, 0, 0.243, 0.1345, green(), { rx: -0.22, dpm: 900 }); }
    put(k);
    for (const s of [0, 1]) { k = K(); k.ball(0.062, 0, 0, 0, c.suit, { d: 1 }); k.cyl(0.05, 0.28, 0, 0.14, 0, c.suit, { r2: 0.044, seg: 7, c: 0 }); put(k); k = K(); k.ball(0.045, 0, 0, 0, c.suit, { d: 0 }); k.cyl(0.044, 0.23, 0, 0.115, 0, c.suit, { r2: 0.036, seg: 7, c: 0 }); k.cyl(0.04, 0.03, 0, 0.235, 0, c.suit2, { seg: 7, c: 0 }); k.box(0.052, 0.11, 0.078, 0, 0.31, 0, c.glove, { c: 0.016 }); k.box(0.038, 0.08, 0.062, 0, 0.392, 0, c.glove, { c: 0.014 }); k.box(0.026, 0.07, 0.026, 0, 0.315, 0.052, c.glove, { c: 0.008, rx: 0.35 }); put(k); }
    for (const s of [0, 1]) { k = K(); k.cyl(0.085, 0.43, 0, 0.215, 0, c.suit2, { r2: 0.062, seg: 8, c: 0 }); put(k); k = K(); k.ball(0.063, 0, 0, 0, c.suit2, { d: 0 }); k.cyl(0.062, 0.36, 0, 0.18, 0, c.suit2, { r2: 0.05, seg: 8, c: 0 }); k.cyl(0.045, 0.1, 0, 0.385, 0, c.shoe, { seg: 8, c: 0 }); put(k); }
    this.feet = [0, 1].map(() => { const q = K(); q.ext([[-0.075, -0.07], [0.17, -0.07], [0.175, -0.035], [0.09, 0.02], [0.03, 0.035], [-0.07, 0.035]], 0.09, 0, 0, 0, c.shoe, { c: 0.012, ry: -Math.PI / 2 }); const m = q.build(); g.add(m); return m; });
    this.hit = -1;
  }
  pose(p) {
    const B = S.bones(p), c = Math.cos(p[2]), s = Math.sin(p[2]), side = [c, 0, -s]; this.B = B;
    B.forEach((b, i) => bone(this.parts[i], b[0], b[1], side));
    this.feet.forEach((f, i) => { const a = B[i ? 9 : 7][1]; f.position.set(a[0], a[1], a[2]); f.rotation.set(0, p[2], 0); });
  }
  mark(i) { if (this.hit === i) return; const set = (m, h) => m.children.forEach(q => { if (q.userData.mat0 === undefined) q.userData.mat0 = q.material; if (q.userData.mat0 === MAT.m) q.material = h ? HIT : q.userData.mat0; }); if (this.hit >= 0) set(this.parts[this.hit], 0); if (i >= 0) set(this.parts[i], 1); this.hit = i; }
}

/* ロボット：太い腕（産業用）と、丸い関節の白い腕（協働） */
class Robot {
  constructor(A, arm, o) {
    o = o || {}; this.arm = arm; const g = this.g = new T.Group(), K = () => new Kit(A), q = arm.L1 / 0.62, cob = o.cob, c1 = cob ? '#f4f5f3' : C.dark, c2 = cob ? '#9fb0b8' : C.or, c3 = cob ? '#c9d0d2' : C.mid; let k;
    this.base = (k = K(), cob ? k.cyl(0.085 * q, 0.06 * q, 0, 0.03 * q, 0, c3, { seg: 12 }).cyl(0.07 * q, arm.h0 - 0.09 * q, 0, (arm.h0 - 0.09 * q) / 2 + 0.05 * q, 0, c1, { seg: 12 }) : k.box(0.56, 0.06, 0.56, 0, 0.03, 0, C.mid).cyl(0.2, 0.22, 0, 0.17, 0, c1, { seg: 12, r2: 0.16 }), k).build(); this.base.position.set(arm.x, arm.y, arm.z); g.add(this.base);
    k = K(); if (cob) { k.cyl(0.075 * q, 0.2 * q, arm.a * 0.5, arm.h0, 0, c2, { ax: 'z', seg: 12 }); } else { k.cyl(0.17, 0.14, 0, 0.35, 0, C.or, { seg: 12 }); k.ext([[-0.13, 0.4], [0.16, 0.4], [0.23, 0.6], [0.16, 0.75], [0.02, 0.75], [-0.15, 0.56]], 0.2, 0, 0, 0, c1, { c: 0.02 }); k.cyl(0.095, 0.27, arm.a, arm.h0, 0, C.or, { ax: 'z', seg: 12 }); k.box(0.16, 0.18, 0.16, -0.13, 0.5, 0, C.mid); }
    this.turn = new T.Group(); this.turn.add(k.build()); this.turn.position.set(arm.x, arm.y, arm.z); g.add(this.turn);
    k = K(); if (cob) { k.cyl(0.058 * q, arm.L1, 0, arm.L1 / 2, 0, c1, { seg: 10 }); k.cyl(0.072 * q, 0.19 * q, 0, arm.L1, 0, c2, { ax: 'x', seg: 12 }); } else { k.ext([[-0.1, -0.02], [-0.075, arm.L1 + 0.02], [0.075, arm.L1 + 0.02], [0.1, -0.02], [0.06, -0.09], [-0.06, -0.09]], 0.15, 0, 0, 0, C.or, { c: 0.018, ry: Math.PI / 2 }); k.cyl(0.085, 0.23, 0, arm.L1, 0, c1, { ax: 'x', seg: 12 }); }
    this.l1 = k.build(); g.add(this.l1);
    k = K(); if (cob) { k.cyl(0.048 * q, arm.L2, 0, arm.L2 / 2, 0, c1, { seg: 10 }); k.cyl(0.056 * q, 0.15 * q, 0, arm.L2, 0, c2, { ax: 'x', seg: 12 }); } else { k.box(0.19, 0.22, 0.2, 0, 0.0, 0, C.or, { c: 0.04 }); k.cyl(0.078, arm.L2 - 0.1, 0, arm.L2 / 2 + 0.05, 0, C.or, { r2: 0.055, seg: 9, c: 0 }); k.cyl(0.062, 0.15, 0, arm.L2, 0, c1, { ax: 'x', seg: 10 }); k.label(0.2, 0.07, 0, arm.L2 * 0.45, 0.085, G.KIT.tora(0.9), { rz: Math.PI / 2, dpm: 300 }); k.label(0.2, 0.07, 0, arm.L2 * 0.45, -0.085, G.KIT.tora(0.9), { rz: Math.PI / 2, ry: Math.PI, dpm: 300 }); }
    this.l2 = k.build(); g.add(this.l2);
    k = K(); const tl = arm.tool; if (o.poke) { k.cyl(0.045 * q, tl * 0.5, 0, tl * 0.25, 0, c3, { seg: 10 }); k.cyl(0.05, tl * 0.5, 0, tl * 0.75, 0, o.pad ? '#2459c4' : '#33363c', { seg: 12, c: 0.015 }); } else { k.cyl(0.045 * q, tl * 0.4, 0, tl * 0.2, 0, c3, { seg: 10 }); k.box(0.17 * q, 0.05 * q, 0.08 * q, 0, tl * 0.46, 0, cob ? C.dark : C.light); }
    this.tl = k.build(); g.add(this.tl); this.f = [];
    if (!o.poke) for (const s of [1, -1]) { const u = K().box(0.02 * q, tl * 0.52, 0.06 * q, 0, tl * 0.74, 0, C.steel, { c: 0.004 }).build(); this.tl.add(u); this.f.push([u, s]); }
    this.q = q;
  }
  pose(c, gr) {
    const p = this.arm.pts(c), w = c[0], side = [-Math.sin(w), 0, Math.cos(w)]; this.p = p; this.turn.rotation.y = -w; bone(this.l1, p[1], p[2], side); bone(this.l2, p[2], p[3], side); bone(this.tl, p[3], p[4], side);
    const x = (0.083 - 0.018 * (gr || 0)) * this.q; this.f.forEach(([m, s]) => { m.position.x = s * x; }); return p;
  }
}
G.BODY3 = { Dummy, Robot, C, HIT };
})(window);
