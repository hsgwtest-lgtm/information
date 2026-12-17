/* 3D部品をつくる道具：面を角ばらせた、粗いポリゴンの部品。色は頂点に持たせ、素材ごとに1つのメッシュへまとめる */
(function (G) {
'use strict';
const T = G.THREE, lin = h => new T.Color(h).convertSRGBToLinear();
const MAT = {
  m: new T.MeshLambertMaterial({ vertexColors: true }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
  glass: new T.MeshLambertMaterial({ color: lin('#dff0f2'), transparent: true, opacity: 0.26, depthWrite: false, side: T.DoubleSide }),
};
/* 角を落とした箱 */
function chamfer(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], pos = [], S = [-1, 1], V = (ax, s) => [0, 1, 2].map(i => s[i] * (i === ax ? H[i] : H[i] - c));
  const tri = (a, b, q) => { const u = b.map((v, i) => v - a[i]), v = q.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = [a[0] + b[0] + q[0], a[1] + b[1] + q[1], a[2] + b[2] + q[2]]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) pos.push(...a, ...q, ...b); else pos.push(...a, ...b, ...q); };
  const quad = (a, b, q, r) => { tri(a, b, q); tri(a, q, r); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, e = (a + 2) % 3; for (const sa of S) { const s = (x, y) => { const o = [0, 0, 0]; o[a] = sa; o[b] = x; o[e] = y; return o; }; quad(V(a, s(-1, -1)), V(a, s(1, -1)), V(a, s(1, 1)), V(a, s(-1, 1))); if (c > 0) for (const sb of S) quad(V(a, s(sb, -1)), V(a, s(sb, 1)), V(b, s(sb, 1)), V(b, s(sb, -1))); } }
  if (c > 0) for (const x of S) for (const y of S) for (const z of S) tri(V(0, [x, y, z]), V(1, [x, y, z]), V(2, [x, y, z]));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
}
/* 回転体。prof：[半径, 高さ] を下から上へ */
function lathe(prof, seg, off) {
  const pos = []; for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; for (let k = 0; k < seg; k++) { const a = (k + (off || 0)) / seg * Math.PI * 2, b = (k + 1 + (off || 0)) / seg * Math.PI * 2, A = [r0 * Math.cos(a), y0, r0 * Math.sin(a)], B = [r1 * Math.cos(a), y1, r1 * Math.sin(a)], C = [r1 * Math.cos(b), y1, r1 * Math.sin(b)], D = [r0 * Math.cos(b), y0, r0 * Math.sin(b)]; if (r1 > 1e-6) pos.push(...A, ...B, ...C); if (r0 > 1e-6) pos.push(...A, ...C, ...D); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
}
const cylProf = (r, h, c, r2) => { r2 = r2 == null ? r : r2; c = Math.min(c || 0, h / 2, r, r2); return c ? [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r2, h / 2 - c], [r2 - c, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [r2, h / 2], [0, h / 2]]; };

/* 文字や標識は、1枚のテクスチャにまとめて描く */
class Atlas {
  constructor(n) {
    this.n = n; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = n; this.g = this.cv.getContext('2d'); this.x = this.y = 2; this.row = 0; this.jobs = [];
    this.tex = new T.CanvasTexture(this.cv); this.tex.encoding = T.sRGBEncoding; this.tex.anisotropy = 8;
    this.mat = new T.MeshLambertMaterial({ map: this.tex, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  add(w, h, draw) {
    w = Math.ceil(w); h = Math.ceil(h); if (this.x + w + 4 > this.n) { this.x = 2; this.y += this.row + 4; this.row = 0; } if (this.y + h > this.n) { console.warn('atlas full'); this.y = 2; }
    const r = [this.x, this.y, w, h]; this.x += w + 4; this.row = Math.max(this.row, h); this.jobs.push([r, draw]); return r;
  }
  paint(r, draw) { const g = this.g; g.save(); g.clearRect(r[0], r[1], r[2], r[3]); g.translate(r[0], r[1]); g.beginPath(); g.rect(0, 0, r[2], r[3]); g.clip(); draw(g, r[2], r[3]); g.restore(); }
  redraw(f) { this.jobs.forEach(([r, d]) => { if (!f || f === d) this.paint(r, d); }); this.tex.needsUpdate = true; }
  uv(r) { const n = this.n; return [r[0] / n, 1 - (r[1] + r[3]) / n, (r[0] + r[2]) / n, 1 - r[1] / n]; }
}
const GO = '"LINE Seed JP","Hiragino Sans","Noto Sans JP",sans-serif', FUDE = '"Yuji Boku","Hiragino Mincho ProN",serif';
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
/* 標識の板：ふちから少し内側に線が入る。o：{bg, fg, line, size, font, w} */
const sign = (text, o) => (g, w, h) => {
  o = o || {}; const r = h * (o.r == null ? 0.1 : o.r), L = String(text).split('\n'), F = o.font === 'fude' ? FUDE : GO, wt = o.font === 'fude' ? '' : (o.w || 800) + ' ';
  if (o.bg !== 'none') { g.fillStyle = o.bg || '#fff'; rr(g, 0, 0, w, h, r); g.fill(); if (o.line) { const k = h * 0.05; g.strokeStyle = o.line; g.lineWidth = h * 0.035; rr(g, k, k, w - 2 * k, h - 2 * k, r * 0.7); g.stroke(); } }
  let fs = (o.size || 0.6) * h / L.length; g.font = wt + fs + 'px ' + F; const m = Math.max(...L.map(t => g.measureText(t).width)), lim = w * 0.88; if (m > lim) { fs *= lim / m; g.font = wt + fs + 'px ' + F; }
  g.fillStyle = o.fg || '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * fs * 1.28 + fs * 0.05));
};
/* 縦書きの札 */
const tate = (text, o) => (g, w, h) => { o = o || {}; if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); } const t = [...text], fs = Math.min(w * (o.size || 0.7), h * 0.94 / t.length); g.font = fs + 'px ' + (o.font === 'go' ? GO : FUDE); g.fillStyle = o.fg || '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(fs * 1.06, h * 0.96 / t.length), y0 = h / 2 - s * (t.length - 1) / 2; t.forEach((c, i) => g.fillText(c, w / 2, y0 + i * s)); };
/* 黄と黒のしま */
const tora = (n) => (g, w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; const p = h * (n || 1.1); for (let x = -h; x < w + h; x += p * 2) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + p, h); g.lineTo(x + p + h, 0); g.lineTo(x + h, 0); g.fill(); } };
const green = (bg) => (g, w, h) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = '#00a063'; const a = Math.min(w, h), k = a * 0.28, l = a * 0.84; g.fillRect((w - k) / 2, (h - l) / 2, k, l); g.fillRect((w - l) / 2, (h - k) / 2, l, k); };

const E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
class Kit {
  constructor(atlas) { this.bins = {}; this.atlas = atlas; this.M = new T.Matrix4(); this.st = []; }
  push(x, y, z, rx, ry, rz) { this.st.push(this.M.clone()); this.M.multiply(new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), ONE)); return this; }
  pop() { this.M = this.st.pop(); return this; }
  raw(geo, hex, bin, x, y, z, o) {
    o = o || {}; const m = new T.Matrix4().compose(P.set(x || 0, y || 0, z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), ONE).premultiply(this.M), g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); g.computeVertexNormals();
    const b = this.bins[bin] || (this.bins[bin] = { p: [], n: [], c: [], u: [] }), p = g.attributes.position.array, n = g.attributes.normal.array, c = lin(hex || '#fff'); for (let i = 0; i < p.length; i++) { b.p.push(p[i]); b.n.push(n[i]); }
    if (bin === 'label') { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i++) b.u.push(u[i]); } else for (let i = 0; i < p.length; i += 3) b.c.push(c.r, c.g, c.b);
    return this;
  }
  box(w, h, d, x, y, z, hex, o) { o = o || {}; const c = o.c == null ? Math.min(0.02, Math.min(w, h, d) * 0.2) : o.c; return this.raw(c < 0.003 ? new T.BoxGeometry(w, h, d) : chamfer(w, h, d, c), hex, o.bin || 'm', x, y, z, o); }
  cyl(r, h, x, y, z, hex, o) { o = o || {}; const rot = o.ax === 'x' ? { rz: -Math.PI / 2 } : o.ax === 'z' ? { rx: Math.PI / 2 } : {}; return this.raw(lathe(cylProf(r, h, o.c == null ? Math.min(0.012, r * 0.2) : o.c, o.r2), o.seg || 10, o.off), hex, o.bin || 'm', x, y, z, Object.assign(rot, o)); }
  rev(prof, x, y, z, hex, o) { o = o || {}; return this.raw(lathe(prof, o.seg || 10, o.off), hex, o.bin || 'm', x, y, z, o); }
  ball(r, x, y, z, hex, o) { o = o || {}; return this.raw(new T.IcosahedronGeometry(r, o.d == null ? 1 : o.d), hex, o.bin || 'm', x, y, z, o); }
  ring(r0, r1, x, y, z, hex, o) { o = o || {}; return this.raw(new T.RingGeometry(r0, r1, o.seg || 48, 1, o.a0 || 0, o.al == null ? Math.PI * 2 : o.al), hex, o.bin || 'm', x, y, z, Object.assign({ rx: -Math.PI / 2 }, o)); }
  pipe(pts, r, hex, o) { o = o || {}; const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), false, 'catmullrom', o.t == null ? 0.3 : o.t); return this.raw(new T.TubeGeometry(cv, o.n || pts.length * 4, r, o.seg || 5, false), hex, o.bin || 'm', 0, 0, 0, o); }
  ext(pts, t, x, y, z, hex, o) { o = o || {}; const b = o.c == null ? 0.008 : o.c, sh = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const h of o.holes || []) sh.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); const g = new T.ExtrudeGeometry(sh, { depth: t - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1, steps: 1 }); g.translate(0, 0, -t / 2 + b); return this.raw(g, hex, o.bin || 'm', x, y, z, o); }
  label(w, h, x, y, z, draw, o) {
    o = o || {}; const d = o.dpm || 420, r = this.atlas.add(w * d, h * d, typeof draw === 'string' ? sign(draw, o) : draw), g = new T.PlaneGeometry(w, h), uv = this.atlas.uv(r), a = g.attributes.uv;
    for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? uv[3] : uv[1]); return this.raw(g, null, 'label', x, y, z, o);
  }
  build(o) {
    o = o || {}; const grp = new T.Group();
    for (const k in this.bins) {
      const b = this.bins[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      if (k === 'label') g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); else if (k !== 'glass') g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
      const me = new T.Mesh(g, k === 'label' ? this.atlas.mat : MAT[k]); me.castShadow = o.cast !== false && k === 'm'; me.receiveShadow = k === 'm' || k === 'label'; if (k === 'glass') me.renderOrder = 5; grp.add(me);
    }
    return grp;
  }
}
/* 光ったり消えたりする小さな部品 */
class Lamp {
  constructor(geo, on, off, parent, x, y, z) { this.a = lin(on); this.b = lin(off); this.m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: this.b.clone() })); this.m.position.set(x, y, z); this.v = 0; parent.add(this.m); }
  set(v) { v = v ? 1 : 0; if (v === this.v) return false; this.v = v; this.m.material.color.copy(v ? this.a : this.b); return true; }
}
/* 2点の間に、+Y 方向に作った部品を置く */
const UP = new T.Vector3(0, 1, 0), VA = new T.Vector3(), VB = new T.Vector3(), VC = new T.Vector3(), VD = new T.Vector3(), MX = new T.Matrix4();
function bone(o, a, b, side) {
  VA.set(a[0], a[1], a[2]); VB.set(b[0], b[1], b[2]).sub(VA); const l = VB.length() || 1e-6; VB.multiplyScalar(1 / l); o.position.copy(VA);
  if (side) { VC.set(side[0], side[1], side[2]); VD.crossVectors(VC, VB).normalize(); VC.crossVectors(VB, VD).normalize(); MX.makeBasis(VC, VB, VD); o.quaternion.setFromRotationMatrix(MX); } else o.quaternion.setFromUnitVectors(UP, VB);
  return l;
}
G.KIT = { T, lin, MAT, Atlas, Kit, Lamp, sign, tate, tora, green, rr, bone, GO, FUDE, lathe, cylProf };
})(window);
