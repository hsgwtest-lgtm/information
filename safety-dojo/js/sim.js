/* 体感機の計算。3D表示とは切り離してあり、画面なしでも動く。
   どの体感機も「設定 → 記録（コマ・できごと・結果）」の関数で、画面はその記録を再生するだけ */
(function (G) {
'use strict';
const DT = 1 / 60, PI = Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), mix3 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];

/* 線分どうしの最短距離 */
function segs(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r); let s, t;
  if (a < 1e-9) { s = 0; t = e < 1e-9 ? 0 : clamp(f / e, 0, 1); } else {
    const c = dot(d1, r); if (e < 1e-9) { t = 0; s = clamp(-c / a, 0, 1); } else {
      const b = dot(d1, d2), n = a * e - b * b; s = n > 1e-9 ? clamp((b * f - c * e) / n, 0, 1) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const c1 = add(p1, mul(d1, s)), c2 = add(p2, mul(d2, t)); return { d: len(sub(c1, c2)), s, t, c1, c2 };
}
/* 2本の骨のひじ（ひざ）の位置。pole はひじの向く方向 */
function knee(a, b, l1, l2, pole) {
  const v = sub(b, a), d = clamp(len(v), 1e-3, l1 + l2 - 1e-3), u = mul(v, 1 / (len(v) || 1)), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let w = sub(pole, mul(u, dot(pole, u))); const n = len(w) || 1; w = mul(w, 1 / n); return [add(add(a, mul(u, x)), mul(w, y)), add(a, mul(u, d))];
}

/* ---------------- ロボットの腕：旋回＋肩＋ひじ、道具の向きは自由 ---------------- */
class Arm {
  constructor(o) { Object.assign(this, { x: 0, y: 0, z: 0, h0: 0.62, a: 0.1, L1: 0.62, L2: 0.62, tool: 0.22, R: [0.1, 0.085, 0.06] }, o); this.reach = this.a + this.L1 + this.L2; }
  /* c = [向き, 半径, 高さ, 道具の傾き]。向きは x=cos, z=sin。点の並び：足元、肩、ひじ、手首、先端 */
  pts(c) {
    const yw = c[0], td = c[3] == null ? -PI / 2 : c[3], tc = Math.cos(td), ts = Math.sin(td), { L1, L2, a, h0, tool } = this;
    let dx = c[1] - tc * tool - a, dy = c[2] - ts * tool - h0, d = Math.hypot(dx, dy); const m = L1 + L2 - 2e-3, n = Math.abs(L1 - L2) + 2e-2;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; } if (d < n) { dx = n; dy = 0; d = n; }
    const e = Math.atan2(dy, dx) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), cy = Math.cos(yw), sy = Math.sin(yw);
    const P = (r, h) => [this.x + cy * r, this.y + h, this.z + sy * r];
    return [P(0, 0), P(a, h0), P(a + L1 * Math.cos(e), h0 + L1 * Math.sin(e)), P(a + dx, h0 + dy), P(a + dx + tc * tool, h0 + dy + ts * tool)];
  }
  /* 床の上の点を [向き, 半径, 高さ] に直す */
  at(x, y, z, near) { let w = Math.atan2(z - this.z, x - this.x); if (near != null) { while (w - near > PI) w -= 2 * PI; while (w - near < -PI) w += 2 * PI; } return [w, Math.hypot(x - this.x, z - this.z), y - this.y]; }
}
/* 腕を、速さと加速度の限りを守って動かす */
class Mover {
  constructor(c) { this.c = c.slice(); this.v = 0; this.leg = null; this.acc = 5; this.dec = 5; }
  to(b) { const a = this.c.slice(), r = (a[1] + b[1]) / 2; this.leg = { a, b: b.slice(), L: Math.max(1e-4, Math.hypot(r * (b[0] - a[0]), b[1] - a[1], b[2] - a[2])), s: 0 }; }
  step(vm, go) {
    const g = this.leg; if (!g) { this.v = 0; return true; }
    const w = go ? Math.min(vm, Math.sqrt(2 * this.dec * Math.max(0, g.L - g.s)) + 0.01) : 0; this.v += clamp(w - this.v, -this.dec * DT, this.acc * DT); if (this.v < 1e-3 && !go) this.v = 0;
    g.s += this.v * DT; const u = clamp(g.s / g.L, 0, 1); this.c = g.b.map((q, i) => mix(g.a[i] == null ? q : g.a[i], q, u)); if (u >= 1) { this.leg = null; return true; } return false;
  }
}

/* ---------------- ダミー人形。寸法はメートル ---------------- */
const D = { hipY: 0.93, hip: 0.095, sho: 0.185, th: 0.43, sh: 0.43, ua: 0.28, fa: 0.43, tor: 0.46, neck: 0.5 };
const REST = [0.25, 0.66, 0.06];
const BONE = ['胴', '頭', '左の上腕', '左の腕', '右の上腕', '右の腕', '左のもも', '左のすね', '右のもも', '右のすね'], BR = [0.135, 0.115, 0.052, 0.044, 0.052, 0.044, 0.075, 0.056, 0.075, 0.056];
/* 姿勢 p：[0 x, 1 z, 2 向き, 3 腰の高さ, 4 前かがみ, 5 首, 6-8 左足, 9-11 右足, 12-14 左の指先, 15-17 右の指先]（足と手は体から見た位置） */
function bones(p) {
  const s = Math.sin(p[2]), c = Math.cos(p[2]), W = (x, y, z) => [p[0] + x * c + z * s, y, p[1] - x * s + z * c], dir = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
  const cl = Math.cos(p[4]), sl = Math.sin(p[4]), up = l => [0, p[3] + l * cl, l * sl], T = (x, l) => { const u = up(l); return W(x, u[1], u[2]); };
  const pel = W(0, p[3], 0), nk = T(0, D.neck), hl = p[4] * 0.45 + p[5], hd = (() => { const u = up(D.neck); return W(0, u[1] + 0.15 * Math.cos(hl), u[2] + 0.15 * Math.sin(hl)); })(), o = [[pel, nk], [nk, hd]];
  for (const k of [1, -1]) { const a = k > 0 ? 12 : 15, S = T(k * D.sho, D.tor), [e, t] = knee(S, W(p[a], p[a + 1], p[a + 2]), D.ua, D.fa, dir(k * 0.5, -0.6, -0.7)); o.push([S, e], [e, t]); }
  for (const k of [1, -1]) { const a = k > 0 ? 6 : 9, H = W(k * D.hip, p[3] - 0.04, 0), [e, t] = knee(H, W(p[a], p[a + 1] + 0.07, p[a + 2]), D.th, D.sh, dir(k * 0.12, 0.1, 1)); o.push([H, e], [e, t]); }
  return o;
}
class Man {
  constructor(x, z, yaw) { this.p = [x, z, yaw || 0, D.hipY, 0, 0, 0.1, 0, 0, -0.1, 0, 0, ...REST, -REST[0], REST[1], REST[2]]; this.ph = 0; }
  local(w) { const p = this.p, dx = w[0] - p[0], dz = w[2] - p[1], s = Math.sin(p[2]), c = Math.cos(p[2]); return [dx * c - dz * s, w[1], dx * s + dz * c]; }
  world(l) { const p = this.p, s = Math.sin(p[2]), c = Math.cos(p[2]); return [p[0] + l[0] * c + l[2] * s, l[1], p[1] - l[0] * s + l[2] * c]; }
  /* 歩く。足は地面に止めたまま運ぶので、すべらない */
  *walk(x, z, v, arms) {
    const p = this.p, S = 0.36 + 0.26 * v; let dx = x - p[0], dz = z - p[1], L = Math.hypot(dx, dz); if (L < 0.02) return;
    const yw = Math.atan2(dx, dz); let y0 = p[2]; while (yw - y0 > PI) y0 += 2 * PI; while (yw - y0 < -PI) y0 -= 2 * PI; p[2] = y0; if (Math.abs(yw - y0) > 0.5) yield* this.turn(yw, 0.3);
    const q = p.slice(); let go = 0, n = 0;
    while (go < L) {
      const k = Math.min(1, n * DT / 0.25), st = Math.min(v * DT * (0.4 + 0.6 * k), L - go); go += st; n++; p[0] += dx / L * st; p[1] += dz / L * st; p[2] += clamp(yw - p[2], -6 * DT, 6 * DT); this.ph += PI * st / S;
      const A = Math.min(1, k, (L - go) / 0.25 + 0.15);
      [[6, 0], [9, PI]].forEach(([i, o], m) => { const f = (this.ph + o) % (2 * PI), sw = f > PI, u = sw ? (f - PI) / PI : f / PI; p[i] = (m ? -1 : 1) * 0.085; p[i + 1] = (sw ? 0.085 * Math.sin(u * PI) : 0) * A; p[i + 2] = (sw ? -S / 2 + S * ease(u) : S / 2 - S * u) * A; });
      const w = Math.sin(this.ph) * 0.17 * A; p[3] = mix(q[3], D.hipY - 0.02 - 0.012 * Math.cos(2 * this.ph), k); p[4] = mix(q[4], 0.05, k); p[5] = mix(q[5], 0, k);
      if (!arms) [[12, 1], [15, -1]].forEach(([i, m]) => { p[i] = mix(q[i], m * 0.24, k); p[i + 1] = mix(q[i + 1], 0.68 + 0.02 * Math.abs(w) / 0.17, k); p[i + 2] = mix(q[i + 2], 0.07 - m * w, k); });
      yield;
    }
    const a = p.slice(); for (let i = 1; i <= 12; i++) { const u = ease(i / 12); p[6] = mix(a[6], 0.1, u); p[7] = mix(a[7], 0, u); p[8] = mix(a[8], 0, u); p[9] = mix(a[9], -0.1, u); p[10] = mix(a[10], 0, u); p[11] = mix(a[11], 0, u); p[3] = mix(a[3], D.hipY, u); p[4] = mix(a[4], 0, u); yield; }
  }
  *turn(yw, t) { const p = this.p; let a = p[2]; while (yw - a > PI) a += 2 * PI; while (yw - a < -PI) a -= 2 * PI; const n = Math.max(1, Math.round((t || 0.35) / DT)); for (let i = 1; i <= n; i++) { p[2] = mix(a, yw, ease(i / n)); yield; } }
  /* 指先を、床の上のある点へ伸ばすための姿勢。届かなければ、かがむ */
  aim(side, w) {
    const l = this.local(w), k = side === 'L' ? 1 : -1; let best = null;
    for (let cr = 0; cr <= 0.46; cr += 0.03) for (let ln = 0; ln <= 1.25; ln += 0.05) { const y = D.hipY - cr, S = [k * D.sho, y + D.tor * Math.cos(ln), D.tor * Math.sin(ln)], d = len(sub(l, S)), c = Math.max(0, d - 0.66) * 60 + ln + cr * 2.2; if (!best || c < best.c) best = { c, ln, y, d }; }
    return { l, ln: best.ln, y: best.y };
  }
  *reach(side, w, t, o) {
    const p = this.p, a = p.slice(), g = this.aim(side, w), i = side === 'L' ? 12 : 15, n = Math.max(1, Math.round(t / DT)); o = o || {};
    for (let k = 1; k <= n; k++) { const u = o.lin ? k / n : ease(k / n); for (let j = 0; j < 3; j++) p[i + j] = mix(a[i + j], g.l[j], u); p[3] = mix(a[3], g.y, u); p[4] = mix(a[4], g.ln, u); p[5] = mix(a[5], 0.25, u); yield; }
  }
  *stand(t) { const p = this.p, a = p.slice(), b = [0, 0, 0, D.hipY, 0, 0, 0.1, 0, 0, -0.1, 0, 0, ...REST, -REST[0], REST[1], REST[2]], n = Math.max(1, Math.round(t / DT)); for (let k = 1; k <= n; k++) { const u = ease(k / n); for (let j = 3; j < 18; j++) p[j] = mix(a[j], b[j], u); yield; } }
  *wait(t) { for (let i = Math.round(t / DT); i > 0; i--) yield; }
  *back(d, v) { const p = this.p, s = Math.sin(p[2]), c = Math.cos(p[2]); for (let m = 0; m < d; m += v * DT) { p[0] -= s * v * DT; p[1] -= c * v * DT; yield; } }
}

/* 当たりの判定：腕の3本と、ダミーの10本の骨 */
function touch(A, prev, pts, B, pB, skip) {
  let best = null;
  for (let i = 1; i < 4; i++) for (let j = 0; j < B.length; j++) {
    if (skip && skip[j]) continue; const r = segs(pts[i], pts[i + 1], B[j][0], B[j][1]), gap = r.d - A.R[i - 1] - BR[j];
    if (!best || gap < best.gap) { const c0 = prev ? mix3(prev[i], prev[i + 1], r.s) : r.c1, v = mul(sub(r.c1, c0), 1 / DT), b0 = pB ? mix3(pB[j][0], pB[j][1], r.t) : r.c2, w = mul(sub(r.c2, b0), 1 / DT); best = { gap, link: i, bone: j, s: r.s, t: r.t, at: mix3(r.c1, r.c2, 0.5), v: len(v), rv: len(sub(v, w)), dir: v }; }
  }
  return best;
}
const partName = h => h.bone === 3 || h.bone === 5 ? (h.t > 0.6 ? '手' : '前腕') : BONE[h.bone].replace(/^[左右]の/, '');

/* =================================================================
   ロボットセル
   設定：sc 場面 A横切る B詰まりを直す C中に人 D教える ／ fence 柵 ／ door 扉(none,plain,sw,cheat) ／ reset 再起動(auto,man)
        lock 自分の錠 ／ scan 見張りセンサ ／ out 外から直せる ／ v 速さ(1,0.5,0.21) ／ en イネーブル ／ sign 標識 ／ edu 教育
   ================================================================= */
const CELL = { arm: { x: 0.35, z: -0.45 }, pick: [-0.62, 0.86, -0.45], put: [1.2, 0.62, -0.3], zf: 0.98, x0: -1.75, x1: 2.0, zb: -1.42, door: [-1.15, -0.3], post: [0.55, 1.3], v: 1.2, scanR: 2.15 };
const cellDef = { sc: 'A', fence: 0, door: 'none', reset: 'man', lock: 0, scan: 0, out: 0, v: 1, en: 0, sign: 0, edu: 0 };
function cellRun(p, ph, full) {
  p = Object.assign({}, cellDef, p); const C = CELL, arm = new Arm(C.arm), up = 0.34, PK = arm.at(...C.pick, PI), PL = arm.at(...C.put, 0), vm = C.v * p.v;
  const hi = c => [c[0], c[1], c[2] + up], MID = [PI / 2, 0.92, 1.0], IDLE = [PK[0] - 0.02, PK[1] + 0.02, PK[2] + 0.36];
  const R = new Mover(p.sc === 'B' ? IDLE : p.sc === 'C' ? hi(PK) : p.sc === 'D' ? [1.1, 0.86, 1.02] : hi(PK));
  const S = { go: p.sc !== 'C', pw: p.sc !== 'C', wait: 0, held: 0, n: 1, g: 0, px: -1.3, jam: p.sc === 'B', sens: p.sc !== 'B', stopT: 0, door: 0, lamp: 2, run: p.sc !== 'D' };
  const F = [], E = [], ev = (k, s, at) => E.push({ t: F0 * DT, k, s, at }); let F0 = 0, hit = null, min = 9, near = null, end = 0, prev = null, pB = null, inRange = false;
  const base = [arm.x, 0.8, arm.z];
  /* ロボットの1サイクル */
  const prog = (function* () {
    const mv = function* (c) { R.to(c); while (R.leg) yield 1; }, w = function* (t) { for (let i = Math.round(t / DT); i > 0; i--) yield 0; };
    if (p.sc === 'B') { while (!S.sens) yield 0; }
    if (p.sc === 'C') { S.held = 1; S.g = 1; S.px = -2.3; }
    for (;;) {
      if (p.sc === 'C' && S.held) { yield* mv(MID); yield* mv(hi(PL)); yield* mv(PL); S.g = 0; S.held = 0; yield* w(0.12); yield* mv(hi(PL)); yield* mv(MID); }
      if (p.sc !== 'B' || S.held) yield* mv(hi(PK)); while (!S.sens) yield 0;
      yield* mv(PK); S.g = 1; yield* w(0.12); S.held = 1; S.px = -2.3; yield* mv(hi(PK)); yield* mv(MID); yield* mv(hi(PL)); yield* mv(PL); S.g = 0; S.held = 0; S.n = S.n % 4 + 1; yield* w(0.12); yield* mv(hi(PL)); yield* mv(MID);
    }
  })();
  const teach = (function* () { R.to([2.5, 1.02, 1.06]); while (R.leg) yield 1; for (;;) yield 0; })();
  let st = 0; const need = () => { if (!st) { const q = p.sc === 'D' ? teach.next().value : prog.next().value; st = 1; return q; } return 1; };
  const cut = why => { if (S.pw) { S.pw = false; S.stopT = 0.08; if (why) ev('stop', why, base); } }, restart = why => { if (!S.pw) { S.pw = true; S.go = true; if (why) ev('evt', why, base); } };
  /* 人の動き */
  const man = new Man(-2.45, 0.6, PI / 2), two = p.sc === 'C' ? new Man(0.72, 0.42, PI * 0.9) : null; let mate = null, me, doorT = 0;
  const shut = function* () { for (let i = 0; i < 24; i++) { doorT = 1 - ease(i / 24); yield; } doorT = 0; };
  if (p.sc === 'A') {
    const z = p.fence ? 1.3 : 0.5; man.p[1] = z; me = (function* () { yield* man.walk(2.45, z, 1.35); yield* man.wait(0.5); })();
  } else if (p.sc === 'I') { me = man.wait(p.T || 9);
  } else if (p.sc === 'B') {
    const dx = p.fence ? (C.door[0] + C.door[1]) / 2 : -0.95, side = [-0.8, 0.84, -0.42];
    if (p.out) { man.p[0] = -1.1; man.p[1] = 1.35; me = (function* () { yield* man.walk(-2.15, 1.3, 1.2); yield* man.walk(-2.2, 0.12, 1.2); yield* man.turn(PI, 0.25); yield* man.reach('R', [-2.25, 0.82, -0.42], 0.5); S.sens = true; S.jam = false; S.px = -0.62; ev('note', '柵の外から詰まりを直した。人は、腕のとどく範囲に入っていない', [-2.2, 0.8, -0.3]); yield* man.wait(0.4); yield* man.stand(0.5); yield* man.wait(1.4); })(); }
    else {
      man.p[0] = dx - 0.1; man.p[1] = 1.45; man.p[2] = PI;
      me = (function* () {
        yield* man.wait(0.3);
        if (p.fence && p.door !== 'none') { yield* man.reach('R', [dx + 0.28, 1.0, C.zf + 0.06], 0.4); for (let i = 0; i <= 24; i++) { doorT = ease(i / 24); if (i === 6 && p.door === 'sw') cut('扉を開けたので、スイッチが働いてロボットの動力が切れた'); yield; } yield* man.stand(0.3); }
        yield* man.walk(dx + 0.02, 0.2, 1.1); yield* man.turn(PI, 0.2);
        if (p.door === 'sw' && p.reset === 'auto' && p.fence) { let i = 0; mate = (function* () { yield* shut(); restart('扉が閉まっただけで、ロボットが動き出した'); })(); while (i++ < 8) yield; }
        yield* man.reach('R', [side[0] + 0.1, side[1], side[2]], 0.55); yield* man.wait(0.35); S.jam = false; S.sens = true; S.px = -0.62; if (S.pw) ev('evt', '詰まりが直り、センサが部品を見つけた。ロボットは「続き」を始める', [-0.62, 0.9, -0.45]);
        yield* man.wait(p.v < 0.3 && S.pw ? 1.5 : 0.5); yield* man.stand(0.4);
        if (p.fence && p.door !== 'none') { yield* man.walk(dx, 1.4, 1.1); yield* man.turn(PI, 0.3); yield* shut(); if (p.door === 'sw') { yield* man.walk(C.post[0], 1.42, 1.2); yield* man.turn(PI, 0.2); yield* man.reach('R', [C.post[0], 1.05, C.post[1] - 0.06], 0.4); restart(); ev('note', '全員が外へ出たのを確かめてから、柵の外のボタンで動かした', [C.post[0], 1.05, C.post[1]]); yield* man.stand(0.4); } yield* man.wait(1.2); } else { yield* man.walk(dx, 1.4, 1.1); yield* man.wait(0.4); }
      })();
    }
  } else if (p.sc === 'C') {
    man.p[0] = -1.6; man.p[1] = 1.42; two.p[3] = 0.6; two.p[4] = 0.75; two.p[15] = -0.15; two.p[16] = 0.1; two.p[17] = 0.62; two.p[12] = 0.16; two.p[13] = 0.5; two.p[14] = 0.3; two.p[8] = 0.12; two.p[11] = -0.12;
    const T2 = two; mate = (function* () { let u = 0; for (;;) { u += DT; T2.p[15] = -0.15 + 0.13 * Math.sin(u * 4.5); yield; } })();
    me = (function* () { yield* man.walk(C.post[0], 1.42, 1.25); yield* man.turn(PI, 0.2); yield* man.reach('R', [C.post[0], 1.05, C.post[1] - 0.06], 0.4); if (p.lock) ev('stop', '起動ボタンを押しても動かない。中の人が、自分の錠で動力を止めている', [C.post[0], 1.05, C.post[1]]); else if (p.scan) ev('stop', '見張りセンサが中の人を見つけている。起動を受け付けない', base); else restart('中に人がいるのに気づかず、起動ボタンを押した'); yield* man.wait(0.25); yield* man.stand(0.4); yield* man.wait(2.6); })();
  } else {
    man.p[0] = -0.12; man.p[1] = 0.62; man.p[2] = 1.9; man.p[12] = 0.1; man.p[13] = 1.08; man.p[14] = 0.3; man.p[15] = -0.1; man.p[16] = 1.1; man.p[17] = 0.3; S.go = false; S.pw = true;
    me = (function* () { yield* man.wait(0.8); S.go = true; ev('evt', '動かす軸をまちがえた。腕が自分のほうへ来る', [0.4, 1.0, 0.4]); const rt = p.en ? 0.45 : 1.35; yield* man.wait(rt); cut(p.en ? '驚いて手をはなした。はなすと止まるスイッチなので、すぐ止まる' : 'あわてて非常停止ボタンを探し、ようやく押した'); yield* man.back(0.16, 0.5); yield* man.wait(1.2); })();
  }
  if (p.scan && p.sc === 'A') S.scanOn = true;
  ev('src', '危険源：力のあるロボットの腕', base);
  for (let i = 0; i < ph * 60; i++) { if (need()) { if (R.step(vm, S.go)) st = 0; } else st = 0; }
  const LIM = 60 * 24; let more = true;
  for (; F0 < LIM && more; F0++) {
    if (!hit) {
      if (me.next().done) more = false; if (mate && mate.next().done) mate = null;
      if (!S.pw) { if (S.stopT > 0) S.stopT -= DT; else S.go = false; }
      if (need()) { if (R.step(vm, S.go)) st = 0; } else st = 0;
      if (!S.held && S.px < -0.6201 && !S.jam && S.pw) { S.px = Math.min(-0.62, S.px + 0.45 * DT); S.sens = S.px > -0.64; } if (S.held) S.sens = false;
    } else if (F0 > end) more = false;
    const pt = arm.pts(R.c), mb = bones(man.p), tb = two ? bones(two.p) : null, who = two && p.sc === 'C' ? tb : mb;
    const inside = p.sc !== 'I' && Math.hypot(who[0][0][0] - arm.x, who[0][0][2] - arm.z) < arm.reach + 0.12; if (inside && !inRange) { inRange = true; ev('sit', p.sc === 'C' ? '危険状態：1人が、まだ柵の中で掃除をしている' : p.sc === 'D' ? '危険状態：人が、腕のすぐそばで教えている' : '危険状態：人が、腕のとどく範囲に入った', who[0][1]); }
    if (p.scan && p.sc === 'A' && S.pw && Math.hypot(man.p[0] - arm.x, man.p[1] - arm.z) < C.scanR) cut('センサが人を見つけ、人がとどく前にロボットが止まった');
    if (!hit && p.sc !== 'I') {
      const h = touch(arm, prev, pt, who, pB); if (h.gap < min) { min = h.gap; near = { at: h.at, part: partName(h), t: F0 * DT }; }
      if (h.gap < 0 && (h.v > 0.03 || R.v > 0.03)) {
        const down = h.dir[1] < -0.3 * h.v && p.sc === 'B'; hit = { part: partName(h), v: h.rv, rv: R.v, at: h.at, clamp: down, bone: h.bone, link: h.link, t: F0 * DT, who: two ? 2 : 1 }; S.go = false; S.pw = false; end = F0 + 60;
        ev('evt', `危険事象：腕が、${hit.part}に当たった`, h.at); E.push({ t: (F0 + 24) * DT, k: 'harm', s: down ? `危害：${hit.part}がコンベヤとの間にはさまれ、骨折などの重いけがになる` : h.rv > 0.5 ? `危害：速さ ${h.rv.toFixed(1)} m/s で${hit.part}を打ち、打撲や骨折になる` : `危害：速さ ${h.rv.toFixed(2)} m/s で${hit.part}に当たる。ゆっくりでも、はさまれると逃げられない`, at: h.at });
      }
    }
    pB = who; prev = pt; const L = hit ? 0 : S.pw ? (S.go && R.v > 0.02 ? 2 : 1) : 0;
    if (full) F.push({ r: [R.c[0], R.c[1], R.c[2], S.g], m: man.p.slice(), m2: two ? two.p.slice() : null, d: doorT, x: S.px, h: S.held, n: S.n, l: L, v: R.v });
  }
  if (!hit && p.sc !== 'I') ev('safe', '当たらなかった', near ? near.at : base);
  E.sort((a, b) => a.t - b.t);
  return { F, E, T: F0 * DT, hit, min, near, safe: !hit };
}
/* いちばん悪いタイミングを探してから、その回を記録する */
function cell(p) {
  let best = 0, bs = -1e9, n = 0, bad = 0; const N = p.sc === 'A' || !p.sc ? 24 : 1;
  if (N > 1) for (let k = 0; k < N; k++) { const r = cellRun(p, k * 0.21, false), s = r.hit ? 100 + r.hit.v * 10 - Math.abs(r.hit.t - 2) : p.scan ? r.min : -r.min; n++; if (r.hit) bad++; if (s > bs) { bs = s; best = k; } }
  const r = cellRun(p, N > 1 ? best * 0.21 : 0, true); r.tries = n || 1; r.bad = N > 1 ? bad : r.hit ? 1 : 0; return r;
}

/* =================================================================
   すき間：台が壁へ近づいて止まる。部位ごとの最小すきま（JIS B 9711）
   ================================================================= */
const GAP = { body: ['体', 0.5], head: ['頭', 0.3], leg: ['脚', 0.18], foot: ['足', 0.12], toe: ['つま先', 0.05], arm: ['腕', 0.12], hand: ['手・こぶし', 0.1], finger: ['指', 0.025] };
function gap(p) {
  const [nm, need] = GAP[p.part], W = 0.82, v = 0.35, F = [], E = [], g = p.gap, sz = need * 0.92; let x = W, hit = null, f = 0, t = 0;
  E.push({ t: 0, k: 'src', s: '危険源：壁に向かって動く台', at: [0, 0.8, 0] }, { t: 0.02, k: 'sit', s: `危険状態：間に${nm}がある`, at: [0, 0.8, 0] });
  for (let i = 0; i < 60 * 5; i++) {
    t = i * DT; if (i > 30 && !hit) x = Math.max(g, x - v * DT); if (!hit && x < sz && x > 0) { hit = { part: nm, v, at: [0, 0.8, 0], clamp: true, t }; E.push({ t, k: 'evt', s: `危険事象：${nm}が、台と壁にはさまれた`, at: [0, 0.8, 0] }, { t: t + 0.5, k: 'harm', s: `危害：台の力が、そのまま${nm}にかかる`, at: [0, 0.8, 0] }); }
    if (hit) { f = Math.min(1, f + DT * 2.5); x = Math.max(g, sz * (1 - 0.08 * f)); } F.push({ x, f }); if ((hit && t > hit.t + 1.4) || (!hit && x <= g && t > (W - g) / v + 1.4)) break;
  }
  const ok = g >= need - 1e-9; if (!hit) E.push({ t: t - 0.6, k: 'safe', s: ok ? `止まったときのすき間は ${Math.round(g * 1000)} mm。${nm}は、はさまれない` : `今回ははさまれなかったが、必要なすき間 ${need * 1000} mm に足りない`, at: [0, 0.8, 0] });
  return { F, E, T: t, hit, safe: ok, need, gap: g };
}

/* =================================================================
   光カーテン：手が面を通ってから、機械が止まるまでの競争
   S：面から危険な所までの距離、T：止まるまでの時間、d：見つけられる太さ（mm）
   ================================================================= */
function dist(T, d) { const C = d <= 40 ? 8 * (d - 14) : 850; let S, K = d <= 40 ? 2000 : 1600, rule = ''; S = K * T + C; if (d <= 40) { if (S > 500) { const q = 1600 * T + C; rule = q < 500 ? 'min' : '1600'; K = 1600; S = Math.max(500, q); } else if (S < 100) { S = 100; rule = '100'; } } return { S, K, C, rule }; }
function curtain(p) {
  const d = p.d || 30, T = p.T, S = p.S, K = S >= 0.5 ? 1.6 : 2, C = Math.max(0, 8 * (d - 14)) / 1000, F = [], E = [], t1 = Math.min(0.05, T * 0.3), tb = T - t1, v0 = 0.55, t0 = 0.9, need = dist(T, d).S / 1000;
  const start = 0.42, tc = t0 + start / K, td = tc + C / K, ts = td + T, th = tc + S / K; let y = 0, dn = 1, hit = null, t = 0; const A = 0.3;
  const N = Math.ceil((Math.max(ts, th) + 1.1) / DT), phase = u => { const w = u * v0 / A, m = w % 2; return m < 1 ? m : 2 - m; };
  const gone = u => { if (u <= td + t1) return u; const q = Math.min(u, ts) - td - t1; return td + t1 + q - q * q / (2 * tb); }, off = phase(gone(ts)), shift = (1 - off) * A / v0;   // 最悪のとき：止まる所がいちばん下
  E.push({ t: 0, k: 'src', s: '危険源：上下に動く道具', at: [0, 0.95, 0] }, { t: tc, k: 'sit', s: '手が、光の面を通った', at: [0, 1, S] }, { t: td, k: 'note', s: C > 0.001 ? `センサが手を見つけた（${Math.round(C * 1000)} mm 入ったところ）` : 'センサが手を見つけた', at: [0, 1, S - C] });
  const safe = th >= ts - 1e-6;
  if (safe) E.push({ t: ts, k: 'stop', s: '機械が止まった。手は、まだとどいていない', at: [0, 0.95, 0] }, { t: th, k: 'safe', s: `手がとどいたときには、もう止まっている（${Math.round((th - ts) * 1000)} ミリ秒の余裕）`, at: [0, 0.95, 0] });
  else { hit = { part: '手', v: v0 * Math.max(0.1, 1 - (th - td - t1) / tb), at: [0, 0.9, 0], clamp: true, t: th }; E.push({ t: th, k: 'evt', s: '危険事象：機械が止まる前に、手がとどいた', at: [0, 0.95, 0] }, { t: th + 0.35, k: 'harm', s: `危害：手がはさまれる。止まるまで、あと ${Math.round((ts - th) * 1000)} ミリ秒かかる`, at: [0, 0.95, 0] }); }
  for (let i = 0; i <= N; i++) { t = i * DT; const u = hit ? Math.min(t, th) : t, h = u < t0 ? start : Math.max(-S, start - (u - t0) * K), run = gone(u); F.push({ h: h, y: phase(run + shift), v: u <= td + t1 ? 1 : clamp(1 - (u - td - t1) / tb, 0, 1), c: u >= tc ? 1 : 0, s: u >= td ? 1 : 0 }); }
  E.sort((a, b) => a.t - b.t);
  return { F, E, T: t, hit, safe: safe && S >= need - 5e-4, race: safe, need, S, tc, td, ts, th, C };
}

/* =================================================================
   接触：協働ロボットが体に当たったときの力。式と値は ISO/TS 15066:2016 の考え方
   ================================================================= */
const BODY = { head: ['頭（ひたい）', 130, 150, 4.4, 0], chest: ['胸', 140, 25, 40, 2], belly: ['腹', 110, 10, 40, 2], arm: ['前腕・手首', 160, 40, 2, 2], hand: ['手・指', 140, 75, 0.6, 2] };
function contact(p) {
  const [nm, lim, k0, mH, mt] = BODY[p.part], k = (p.pad ? 1 / (1 / k0 + 1 / 12) : k0) * 1000, mR = (p.M == null ? 12 : p.M) / 2 + (p.mL == null ? 1 : p.mL), mu = p.clamp ? mR : 1 / (1 / mH + 1 / mR), pk = p.v * Math.sqrt(mu * k), tau = PI * Math.sqrt(mu / k), hold = p.clamp ? (p.lim == null ? 120 : p.lim) : 0;
  const F = [], E = [], t0 = 0.8, go = Math.min(0.5, 0.42 / p.v), run = Math.max(0.12, p.v * go); let t = 0; const at = [0, 1.2, 0], f = u => u < 0 ? 0 : p.clamp ? (u < tau / 2 ? pk * Math.sin(PI * u / tau) : hold + (pk - hold) * Math.exp(-(u - tau / 2) / 0.07)) : (u < tau ? pk * Math.sin(PI * u / tau) : 0);
  const okP = mt > 0 && pk <= lim * mt, okH = !p.clamp || hold <= lim, N = Math.round((t0 + 1.7) / DT);
  E.push({ t: 0, k: 'src', s: `危険源：${(p.v * 1000).toFixed(0)} mm/s で動く腕`, at }, { t: t0, k: 'evt', s: `${nm}に当たった。いちばん強い力は ${Math.round(pk)} N`, at });
  if (p.clamp) E.push({ t: t0 + 0.5, k: okH ? 'note' : 'harm', s: `はさまれたまま、${Math.round(hold)} N で押され続けている`, at });
  E.push({ t: t0 + (p.clamp ? 1.0 : 0.6), k: okP && okH ? 'safe' : 'harm', s: !mt ? '頭や顔は、当たること自体を許さない' : !okP ? `当たった瞬間の目安 ${lim * mt} N をこえた` : !okH ? `押され続けるときの目安 ${lim} N をこえた` : '力は目安の中におさまった', at });
  for (let i = 0; i <= N; i++) { t = i * DT; const u = t - t0; F.push({ x: u < 0 ? clamp(-u / go, 0, 1) * run : 0, f: f(u), k: u < 0 ? 0 : p.clamp ? 0 : Math.min(1, u / 0.35) }); }
  const cv = []; for (let u = 0; u <= 1.2; u += 0.004) cv.push([u, f(u)]);
  return { F, E, T: t, hit: okP && okH ? null : { part: nm, at, t: t0 }, safe: okP && okH, pk, hold, lim, mt, tau, okP, okH, cv, vmax: mt ? lim * mt / Math.sqrt(mu * k) : 0, t0 };
}

/* =================================================================
   研究机：AIが動かす小さな腕。ふだんの動きと、知らない物を見たときの動き
   設定：lim 動ける範囲の制限 ／ spd 速さの制限 ／ hold はなすと止まるスイッチ ／ say AIに「人に近づくな」と教えるだけ
   ================================================================= */
const AIB = { arm: { x: 0, z: -0.2, y: 0.74, h0: 0.22, a: 0.03, L1: 0.34, L2: 0.34, tool: 0.12, R: [0.05, 0.042, 0.035] }, edge: 0.14, man: [0.08, 0.76] };
function ai(p) {
  const arm = new Arm(AIB.arm), F = [], E = [], A = (x, y, z, n) => arm.at(x, y, z, n == null ? PI / 2 : n), R = new Mover(A(-0.2, 0.98, 0)); R.acc = 8; R.dec = 8;
  const vm = p.spd ? 0.25 : 1.3, man = new Man(AIB.man[0], AIB.man[1], PI); Object.assign(man.p, {}); man.p[12] = 0.12; man.p[13] = 0.78; man.p[14] = 0.42; man.p[15] = -0.16; man.p[16] = 0.78; man.p[17] = 0.4; man.p[4] = 0.1;
  let t = 0, hit = null, go = true, g = 0, wild = 0, lam = 0, prev = null, pB = null, min = 9, end = 1e9, lt = 0, tr = []; const ev = (k, s, at) => E.push({ t, k, s, at });
  const seq = (function* () {
    const mv = function* (c) { R.to(c); while (R.leg) yield 1; };
    if (p.spd) { R.c = A(0.02, 0.95, -0.05); yield* mv(A(0.25, 0.95, -0.05)); }
    for (let i = p.spd ? 2 : 0; i < 2; i++) { yield* mv(A(-0.24, 0.95, -0.1 + i * 0.1)); yield* mv(A(-0.24, 0.8, -0.1 + i * 0.1)); g = 1; yield* mv(A(-0.24, 0.95, -0.1 + i * 0.1)); yield* mv(A(0.25, 0.95, -0.05)); yield* mv(A(0.25, 0.82, -0.05)); g = 0; yield* mv(A(0.25, 0.95, -0.05)); }
    wild = 1; ev('evt', '照明の映りこみを、部品と見まちがえた。腕が、見たことのない向きへ動く', [0.05, 1, 0.1]); yield* mv(A(0.3, 0.96, 0.3)); yield* mv(A(0.2, 0.82, 0.36)); yield* mv(A(-0.2, 0.83, 0.36)); for (;;) yield 0;
  })();
  const calm = (function* () { while (!wild) yield; if (p.hold) { for (let i = 0; i < 27; i++) yield; go = false; ev('stop', 'おかしいと気づいて手をはなした。はなすと止まるスイッチなので、動力が切れた', [AIB.man[0], 1.0, 0.5]); } for (let i = 0; i < 150; i++) yield; end = t; })();
  let st = 0; ev('src', '危険源：AIが動かす腕', [0, 1, -0.28]);
  for (let i = 0; i < 60 * 20 && t < end; i++) {
    t = i * DT; calm.next();
    if (!hit) {
      if (!st) st = seq.next().value ? 1 : 0; const c0 = R.c.slice(); if (st && R.step(vm, go)) st = 0;
      if (p.lim) { const q = arm.pts(R.c)[4], z = q[2]; if (z > AIB.edge) { R.c = c0; R.v = 0; if (go) { go = false; ev('stop', '動ける範囲の端で、AIとは別の回路が止めた', q); lam = 1; } } }
    }
    const pt = arm.pts(R.c), mb = bones(man.p), h = touch(arm, prev, pt, mb, pB); min = Math.min(min, h.gap); tr.push(pt[4]);
    if (!hit && h.gap < 0) { hit = { part: partName(h), v: h.rv, at: h.at, bone: h.bone, t, clamp: false }; ev('evt', `危険事象：腕が、${hit.part}に当たった（${h.rv.toFixed(2)} m/s）`, h.at); E.push({ t: t + 0.4, k: 'harm', s: p.spd ? '危害：ゆっくりなので軽いが、先がとがっていれば、けがになる' : '危害：先のとがった道具なら、深い傷になる', at: h.at }); end = t + 1.2; }
    prev = pt; pB = mb; F.push({ r: [R.c[0], R.c[1], R.c[2], g], m: man.p.slice(), w: wild, l: !go || hit ? 0 : 2 });
  }
  if (!hit) ev('safe', '人のいる側へは来なかった', [0, 1, 0.2]); E.sort((a, b) => a.t - b.t);
  return { F, E, T: t, hit, safe: !hit, min, trace: tr };
}

/* =================================================================
   手順の体感機：残ったエネルギー（上下する重い台）。触るたびに状態が変わる
   ================================================================= */
class Energy {
  constructor() { this.reset(); }
  reset() { Object.assign(this, { run: 1, pw: 1, lk: 0, air: 1, mpa: 0.5, pin: 0, y: 1, dir: -1, vy: 0, log: [], acc: null, done: 0, tried: 0, near: 0, t: 0, u: 0, show: 0.5 }); return this; }
  say(k, s) { this.log.push({ k, s }); this.last = { k, s }; return s; }
  act(a) {
    if (this.acc || this.done) return '';
    if (a === 'stop') { if (!this.run) return this.say('note', 'もう止まっている'); this.run = 0; return this.say('note', '停止ボタンで止めた。動力は、まだつながっている'); }
    if (a === 'pw') { if (this.lk) return this.say('note', '錠がかかっていて、動かせない'); this.pw = this.pw ? 0 : 1; if (this.pw) return this.say('note', '電源を入れた'); this.run = 0; return this.say('ok', '電源を切った。だれかが入れれば、また動く'); }
    if (a === 'lk') { if (this.lk) { this.lk = 0; return this.say('note', '錠を外した'); } if (this.pw || this.air) return this.say('note', this.pw ? '電源が入ったままでは、錠をかけられない' : 'エアの元栓が開いたままでは、錠をかけられない'); this.lk = 1; return this.say('ok', '電源と元栓に、自分の錠と札をかけた。かぎは自分が持つ'); }
    if (a === 'air') { if (this.lk) return this.say('note', '錠がかかっていて、動かせない'); this.air = this.air ? 0 : 1; if (this.air) { this.mpa = 0.5; return this.say('note', '元栓を開けた'); } return this.say('ok', '元栓を閉めた。圧力計は、まだ 0.5 MPa をさしている'); }
    if (a === 'pin') { if (this.pin) { this.pin = 0; return this.say('note', 'ピンを抜いた'); } if (this.run) return this.say('note', '動いているうちは、ピンを入れられない'); if (this.y < 0.95) return this.say('note', '台が上にいないと、穴が合わない'); this.pin = 1; return this.say('ok', '落下防止のピンを入れた。重い台は、もう落ちない'); }
    if (a === 'ex') { if (this.air) return this.say('note', '元栓が開いているので、抜いてもすぐにたまる'); if (this.mpa < 0.01) return this.say('note', 'もう抜けている'); this.mpa = 0; if (!this.pin) { this.fall = 1; this.near = 1; return this.say('evt', 'エアを抜いたとたん、ささえを失った台が落ちた。下に人がいたら、はさまれていた'); } return this.say('ok', 'エアを抜いた。圧力計が 0 になった'); }
    if (a === 'try') { if (this.run) return this.say('note', '先に、停止ボタンで止める'); this.tried = 1; if (this.pw) { this.run = 1; return this.say('evt', '起動ボタンで動き出した。電源が切れていない'); } return this.say('ok', '起動ボタンを押しても動かない。止まっていることを確かめた'); }
    if (a === 'work') {
      if (this.run) return this.hurt('動いている機械に手を入れた');
      if (this.pw || !this.lk) return this.hurt(this.pw ? '動力がつながったまま。センサの信号ひとつで、台が動き出した' : '錠がない。ほかの人が、作業中と知らずに動力を入れた');
      if (this.mpa > 0.01) return this.hurt(this.pin ? '配管をゆるめたとたん、残っていたエアがふき出した' : '配管をゆるめたとたん、残っていたエアが抜けて台が落ちた');
      if (!this.pin && this.y > 0.2) return this.hurt('ささえのない台が落ちた');
      this.done = 1; this.say('safe', this.tried ? '無事に作業が終わった。動力も、残ったエネルギーもない' : '無事に終わった。でも、起動ボタンで確かめるのを忘れている'); return this.last.s;
    }
    return '';
  }
  hurt(s) { this.acc = s; this.hurtT = 0; return this.say('harm', s); }
  step(dt) {
    this.t += dt; const g = 9.8;
    if (this.run && !this.acc && !this.pin) { this.y += this.dir * dt * 0.75; if (this.y < 0.12) { this.y = 0.12; this.dir = 1; } if (this.y > 1) { this.y = 1; this.dir = -1; } }
    else if (!this.run && !this.fall && !this.acc && this.mpa > 0.01 && this.y < 1 && !this.pin) this.y = Math.min(1, this.y + dt * 0.6);                       // 止めると、エアの力で上へ戻って待つ
    if (this.acc) { this.hurtT += dt; if (this.hurtT > 0.35 && !this.pin) { this.vy += g * dt; this.y = Math.max(0.3, this.y - this.vy * dt); } }
    if (this.fall && !this.acc) { this.vy += g * dt; this.y = Math.max(0, this.y - this.vy * dt * 1.6); }
    this.show += (this.mpa - this.show) * Math.min(1, dt * 5);
  }
}
/* 手順の体感機：非常停止と2つの接触器 */
class Circuit {
  constructor(a) { this.reset(a); }
  reset(a) { Object.assign(this, { arch: a || this.arch || 'one', co: 0, w1: 0, w2: 0, es: 0, sp: 0, log: [], last: null, t: 0, bad: 0, found: 0, hits: [] }); return this; }
  get c1() { return this.co || this.w1 ? 1 : 0; } get c2() { return this.co || this.w2 ? 1 : 0; } get on() { return this.arch === 'one' ? this.c1 : this.c1 && this.c2 ? 1 : 0; }
  say(k, s) { this.log.push({ k, s }); this.last = { k, s }; this.hits.push(k); return s; }
  act(a) {
    if (a === 'go') {
      if (this.es) return this.say('note', '非常停止ボタンが、押されたままになっている'); if (this.co) return this.say('note', 'もう動いている');
      if (this.arch === 'mon' && (this.c1 || this.c2)) { this.found = 1; return this.say('stop', '見張りの回路が、はなれない接点を見つけた。起動させない'); }
      this.co = 1; return this.say('note', '起動した');
    }
    if (a === 'es') {
      if (this.es) { this.es = 0; return this.say('note', 'ボタンを引いて戻した。戻しただけでは、動き出さない'); }
      this.es = 1; const was = this.on; this.co = 0; if (!was) return this.say('note', '非常停止ボタンを押した'); if (this.on) { this.bad = 1; return this.say('harm', '非常停止を押したのに、止まらない。接点がとけてくっついている'); }
      const w = this.w1 || this.w2; return this.say(w ? 'stop' : 'safe', w ? `${this.w1 ? 'K1' : 'K2'}はくっついたまま。もう1つの接点が、かわりに止めた` : '止まった');
    }
    if (a === 'w1' || a === 'w2') { const k = a; if (!this.co) return this.say('note', '電気が流れているときに、くっつく。先に起動する'); if (this[k]) return this.say('note', 'もうくっついている'); this[k] = 1; return this.say('evt', `${k === 'w1' ? 'K1' : 'K2'}の接点が、とけてくっついた。見た目では分からない`); }
    if (a === 'fix') { this.w1 = this.w2 = 0; this.found = 0; return this.say('ok', '接触器を新しいものに替えた'); }
    return '';
  }
  step(dt) { this.t += dt; this.sp += ((this.on ? 1 : 0) - this.sp) * Math.min(1, dt * (this.on ? 2.2 : 2.6)); if (!this.on && this.sp < 0.01) this.sp = 0; }
}

G.SIM = { DT, Arm, Mover, Man, bones, BR, BONE, REST, D, segs, CELL, cellDef, cellRun, cell, GAP, gap, dist, curtain, BODY, contact, AIB, ai, Energy, Circuit, clamp, mix, ease };
})(typeof window === 'undefined' ? globalThis : window);
