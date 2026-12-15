// craft.js — bring a model into the real world: the shape as an STL for a 3D
// printer, and its colors as a paper net (展開図) on A4 to cut out and glue on.
// The net is unfolded so the faces stay joined in as few pieces as possible:
// faces are added one by one along shared edges (closest to the middle first),
// skipping any that would overlap the paper already laid out or outgrow the page.
// Model space: x, y on the ground, z up (same as the saved model).

export const A4 = { w: 210, h: 297 };
const MARGIN = 10, HEADER = 16;
const AREA = { w: A4.w - 2 * MARGIN, h: A4.h - 2 * MARGIN - HEADER };

// ------------------------------------------------------------------ mesh

/** Saved model → welded mesh with per-face texture info. */
export function weld(model) {
  const P = model.positions, UV = model.uvs;
  const T = P.length / 9;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const q = 1e5 / Math.max(1e-9, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  const map = new Map(), verts = [], tris = [], uvs = [], tex = new Int32Array(T);
  for (const g of model.groups) for (let t = g.start / 3; t < (g.start + g.count) / 3; t++) tex[t] = g.tex;
  for (let t = 0; t < T; t++) {
    const f = [];
    for (let c = 0; c < 3; c++) {
      const i = 3 * (3 * t + c);
      const key = `${Math.round(P[i] * q)},${Math.round(P[i + 1] * q)},${Math.round(P[i + 2] * q)}`;
      let v = map.get(key);
      if (v === undefined) { v = verts.length; map.set(key, v); verts.push([P[i], P[i + 1], P[i + 2]]); }
      f.push(v);
      uvs.push(UV[2 * (3 * t + c)], UV[2 * (3 * t + c) + 1]);
    }
    tris.push(f);
  }
  // keep only real triangles
  const keep = [];
  for (let t = 0; t < T; t++) {
    const [a, b, c] = tris[t];
    if (a === b || b === c || a === c) continue;
    if (area3(verts[a], verts[b], verts[c]) < 1e-12) continue;
    keep.push(t);
  }
  return {
    verts,
    tris: keep.map((t) => tris[t]),
    uvs: keep.map((t) => uvs.slice(6 * t, 6 * t + 6)),
    tex: keep.map((t) => tex[t]),
    lo, hi,
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
function area3(a, b, c) { return len(cross(sub(b, a), sub(c, a))) / 2; }
function normal(m, t) {
  const [a, b, c] = m.tris[t].map((v) => m.verts[v]);
  const n = cross(sub(b, a), sub(c, a)), l = len(n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** Edges shared by two faces: key → [{t, k}] (k = edge k from corner k to k+1). */
function edgeMap(m) {
  const E = new Map();
  m.tris.forEach((f, t) => {
    for (let k = 0; k < 3; k++) {
      const a = f[k], b = f[(k + 1) % 3];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!E.has(key)) E.set(key, []);
      E.get(key).push({ t, k });
    }
  });
  return E;
}

/** Holes / odd edges: 0 means the shape is closed (good for printing). */
export function openEdges(m) {
  let n = 0;
  for (const list of edgeMap(m).values()) if (list.length !== 2) n++;
  return n;
}

// ---------------------------------------------------------------- unfold

function tri2Overlap(A, B) {
  // separating axis test on two 2D triangles, slightly shrunk so shared edges don't count
  const shrink = (T) => {
    const cx = (T[0][0] + T[1][0] + T[2][0]) / 3, cy = (T[0][1] + T[1][1] + T[2][1]) / 3;
    return T.map((p) => [cx + (p[0] - cx) * 0.985, cy + (p[1] - cy) * 0.985]);
  };
  const a = shrink(A), b = shrink(B);
  for (const T of [a, b]) {
    for (let i = 0; i < 3; i++) {
      const p = T[i], q = T[(i + 1) % 3];
      const nx = q[1] - p[1], ny = p[0] - q[0];
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const v of a) { const d = v[0] * nx + v[1] * ny; amin = Math.min(amin, d); amax = Math.max(amax, d); }
      for (const v of b) { const d = v[0] * nx + v[1] * ny; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
      if (amax <= bmin || bmax <= amin) return false;
    }
  }
  return true;
}

const fitsPage = (w, h) => (w <= AREA.w && h <= AREA.h) || (w <= AREA.h && h <= AREA.w);

/**
 * Unfold at `scale` (mm per model unit). Returns pieces: [{faces: [t], pos: Map t → [[x,y]×3]}]
 * plus which edges stayed joined.
 */
export function unfold(m, scale, { start = 0, stretch = 0, longFirst = 1 } = {}) {
  const E = edgeMap(m);
  const T = m.tris.length;
  const piece = new Int32Array(T).fill(-1);
  const pos = new Array(T);
  const joined = new Set();
  const pieces = [];
  const areas = m.tris.map((f) => area3(...f.map((v) => m.verts[v])));
  const neighbor = (t, k) => {
    const f = m.tris[t], a = f[k], b = f[(k + 1) % 3];
    const list = E.get(a < b ? `${a}_${b}` : `${b}_${a}`);
    if (!list || list.length !== 2) return null;
    const o = list[0].t === t ? list[1] : list[0];
    return o.t === t ? null : o;
  };
  const place = (t, k, n) => {
    // lay face n against edge k of face t (already placed), on the far side
    const f = m.tris[t], g = m.tris[n.t];
    const ua = f[k], ub = f[(k + 1) % 3];
    const P2 = pos[t], U2 = P2[k], V2 = P2[(k + 1) % 3], O2 = P2[(k + 2) % 3];
    const w = g.find((v) => v !== ua && v !== ub);
    const U = m.verts[ua], V = m.verts[ub], W = m.verts[w];
    const e = sub(V, U), el2 = dot(e, e);
    const s = dot(sub(W, U), e) / el2;
    const perp = sub(sub(W, U), e.map((x) => x * s));
    const h = len(perp) * scale;
    const E2 = [V2[0] - U2[0], V2[1] - U2[1]], El = Math.hypot(...E2) || 1;
    let N = [-E2[1] / El, E2[0] / El];
    if ((O2[0] - U2[0]) * N[0] + (O2[1] - U2[1]) * N[1] > 0) N = [-N[0], -N[1]];
    const W2 = [U2[0] + s * E2[0] + h * N[0], U2[1] + s * E2[1] + h * N[1]];
    const out = g.map((v) => (v === ua ? U2 : v === ub ? V2 : W2));
    return out;
  };
  const firstPlace = (t) => {
    // Faces turn counter-clockwise seen from outside. The paper's y axis points
    // down, so the third corner goes above the first edge (negative y): then
    // the printed side shows every face as seen from outside, not mirrored.
    // (Pieces only ever turn after this, never flip, so all faces follow.)
    const [a, b, c] = m.tris[t].map((v) => m.verts[v]);
    const ab = sub(b, a), ac = sub(c, a), L = len(ab);
    const x = dot(ac, ab) / L, y = len(cross(ab, ac)) / L;
    return [[0, 0], [L * scale, 0], [x * scale, -y * scale]];
  };
  for (;;) {
    let seed = -1;
    if (!pieces.length && start) {
      // try other starting faces: the n-th largest
      const order = [...areas.keys()].sort((a, b) => areas[b] - areas[a]);
      seed = order[Math.min(start, T - 1)];
    } else {
      for (let t = 0; t < T; t++) if (piece[t] < 0 && (seed < 0 || areas[t] > areas[seed])) seed = t;
    }
    if (seed < 0) break;
    const id = pieces.length, faces = [seed];
    piece[seed] = id;
    pos[seed] = firstPlace(seed);
    let bb = bbox(pos[seed]);
    const cen = centroid(pos[seed]);
    const frontier = [];
    const push = (t) => { for (let k = 0; k < 3; k++) { const n = neighbor(t, k); if (n && piece[n.t] < 0) frontier.push({ t, k, n }); } };
    push(seed);
    while (frontier.length) {
      // closest to the piece's start first: pieces grow round, not in long arms
      let bi = -1, bd = Infinity;
      for (let i = 0; i < frontier.length; i++) {
        const c = frontier[i];
        if (piece[c.n.t] >= 0) continue;
        const p = pos[c.t], mid = [(p[c.k][0] + p[(c.k + 1) % 3][0]) / 2, (p[c.k][1] + p[(c.k + 1) % 3][1]) / 2];
        // keep long edges joined (cut the short ones: fewer, cleaner cut lines),
        // and grow round rather than in long arms (stretch > 0 allows longer pieces)
        const el = Math.hypot(p[c.k][0] - p[(c.k + 1) % 3][0], p[c.k][1] - p[(c.k + 1) % 3][1]);
        const d = Math.hypot((mid[0] - cen[0]) * (1 - stretch), mid[1] - cen[1]) - longFirst * 3 * el;
        if (d < bd) { bd = d; bi = i; }
      }
      if (bi < 0) break;
      const c = frontier.splice(bi, 1)[0];
      const p2 = place(c.t, c.k, c.n);
      const nb = bbox(p2, bb);
      if (!fitsPage(nb[2] - nb[0], nb[3] - nb[1])) continue;
      let hit = false;
      for (const o of faces) {
        const q = pos[o];
        const ob = bbox(q), tb = bbox(p2);
        if (ob[2] < tb[0] || tb[2] < ob[0] || ob[3] < tb[1] || tb[3] < ob[1]) continue;
        if (tri2Overlap(p2, q)) { hit = true; break; }
      }
      if (hit) continue;
      piece[c.n.t] = id;
      pos[c.n.t] = p2;
      faces.push(c.n.t);
      bb = nb;
      joined.add(edgeKey(m, c.t, c.k));
      push(c.n.t);
    }
    pieces.push({ faces });
  }
  return { pieces, pos, piece, joined, E };
}

function edgeKey(m, t, k) {
  const f = m.tris[t], a = f[k], b = f[(k + 1) % 3];
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}
function bbox(P, b = [Infinity, Infinity, -Infinity, -Infinity]) {
  const o = b.slice();
  for (const p of P) { o[0] = Math.min(o[0], p[0]); o[1] = Math.min(o[1], p[1]); o[2] = Math.max(o[2], p[0]); o[3] = Math.max(o[3], p[1]); }
  return o;
}
const centroid = (P) => [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];

// ---------------------------------------------------------------- layout

/** Turn each piece to its tightest box and shelf-pack them onto A4 pages. */
export function layout(m, un) {
  const items = un.pieces.map((pc, id) => {
    const pts = pc.faces.flatMap((t) => un.pos[t]);
    let best = null;
    for (let deg = 0; deg < 180; deg += 3) {
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      const b = bbox(pts.map((p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]));
      const w = b[2] - b[0], h = b[3] - b[1];
      if (w > AREA.w || h > AREA.h) continue;
      const score = w * h + (h < w ? 0 : 0.001);
      if (!best || score < best.score) best = { score, a, b, w, h };
    }
    if (!best) {
      const b = bbox(pts);
      best = { a: 0, b, w: b[2] - b[0], h: b[3] - b[1] };
    }
    return { id, ...best };
  });
  items.sort((p, q) => q.h - p.h);
  const pages = [];
  let page = null, x = 0, y = 0, rowH = 0;
  const GAP = 4;
  for (const it of items) {
    if (!page) { page = []; pages.push(page); x = 0; y = 0; rowH = 0; }
    if (x + it.w > AREA.w) { x = 0; y += rowH + GAP; rowH = 0; }
    if (y + it.h > AREA.h) { page = []; pages.push(page); x = 0; y = 0; rowH = 0; }
    page.push({ ...it, ox: MARGIN + x - it.b[0], oy: MARGIN + HEADER + y - it.b[1] });
    x += it.w + GAP;
    rowH = Math.max(rowH, it.h);
  }
  // final 2D (mm, page coordinates) for every face
  const place = new Array(m.tris.length);
  pages.forEach((pg, pi) => {
    for (const it of pg) {
      const c = Math.cos(it.a), s = Math.sin(it.a);
      for (const t of un.pieces[it.id].faces) {
        place[t] = { page: pi, pts: un.pos[t].map((p) => [p[0] * c - p[1] * s + it.ox, p[0] * s + p[1] * c + it.oy]) };
      }
    }
  });
  return { pages: pages.length, place };
}

// ---------------------------------------------------------------- drawing

function affine(src, dst) {
  // matrix taking the three src points onto the three dst points
  const [s0, s1, s2] = src, [d0, d1, d2] = dst;
  const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  if (Math.abs(den) < 1e-9) return null;
  const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
  const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
  const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
  const d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
  return [a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]];
}

/**
 * Plan everything for a print height (mm): unfold, lay out, and remember what
 * to draw. Returns {pages, pieces, size:[w,d,h] mm, scale, open, draw(page, dpi) → canvas}.
 */
export function planCraft(model, images, heightMM, { folds = true, labels = true, title = '' } = {}) {
  const m = weld(model);
  const H = m.hi[2] - m.lo[2] || 1;
  const scale = heightMM / H;
  // a few different starts; keep the one with the fewest pieces, then fewest pages
  let un = null, lay = null, best = Infinity;
  for (let i = 0; i < 16; i++) {
    const u = unfold(m, scale, { start: (i % 8) * 3, stretch: i % 2 ? 0.4 : 0, longFirst: i < 8 ? 1 : 0.3 });
    const l = layout(m, u);
    const small = u.pieces.filter((p) => p.faces.length < 4).length;
    let cut = 0;
    for (const [key, list] of u.E) if (list.length === 2 && !u.joined.has(key)) { const f = m.tris[list[0].t], kk = list[0].k; cut += len(sub(m.verts[f[kk]], m.verts[f[(kk + 1) % 3]])) * scale; }
    const score = u.pieces.length * 10 + small * 3 + l.pages * 100 + cut * 0.05;
    if (score < best) { best = score; un = u; lay = l; }
  }
  const E = un.E;
  // edges to draw: cut (outline) or fold (mountain / valley), plus matching numbers on cuts
  const lines = [];
  const marks = [];
  let label = 0;
  for (const [key, list] of E) {
    if (list.length !== 2) {
      for (const { t, k } of list) lines.push({ t, k, kind: 'cut' });
      continue;
    }
    const [A, B] = list;
    if (un.joined.has(key)) {
      const na = normal(m, A.t), nb = normal(m, B.t);
      const angle = Math.acos(Math.max(-1, Math.min(1, dot(na, nb))));
      if (angle < (2.5 * Math.PI) / 180) continue; // flat: no line
      const ca = centroidOf(m, A.t), cb = centroidOf(m, B.t);
      const convex = dot(na, sub(cb, ca)) < 0;
      lines.push({ t: A.t, k: A.k, kind: convex ? 'mountain' : 'valley' });
    } else {
      lines.push({ t: A.t, k: A.k, kind: 'cut' }, { t: B.t, k: B.k, kind: 'cut' });
      label++;
      marks.push({ t: A.t, k: A.k, n: label }, { t: B.t, k: B.k, n: label });
    }
  }
  const size = [(m.hi[0] - m.lo[0]) * scale, (m.hi[1] - m.lo[1]) * scale, heightMM];

  // Faces no photo saw from the front (the bottom and the underside: every photo
  // is taken from above) only have a picture of something else, seen through the
  // object and mirrored. On paper they get a plain color instead: the average
  // of the sides just above them.
  const det2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const unseen = new Uint8Array(m.tris.length);
  for (let t = 0; t < m.tris.length; t++) {
    const uv = m.uvs[t];
    const src = [0, 1, 2].map((c) => [uv[2 * c], 1 - uv[2 * c + 1]]);
    if (det2(...src) * det2(...lay.place[t].pts) <= 0) unseen[t] = 1;
  }
  const plain = (() => {
    const sum = [0, 0, 0];
    let n = 0;
    const zLow = m.lo[2] + 0.3 * (m.hi[2] - m.lo[2]);
    const ctxs = images.map((img) => { try { return img.getContext?.('2d', { willReadFrequently: true }) || null; } catch { return null; } });
    for (let t = 0; t < m.tris.length; t++) {
      if (unseen[t] || normal(m, t)[2] < -0.3 || centroidOf(m, t)[2] > zLow) continue;
      const g = ctxs[m.tex[t]], img = images[m.tex[t]];
      if (!g) continue;
      const uv = m.uvs[t];
      const u = (uv[0] + uv[2] + uv[4]) / 3, v = (uv[1] + uv[3] + uv[5]) / 3;
      const px = g.getImageData(Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width))), Math.min(img.height - 1, Math.max(0, Math.floor((1 - v) * img.height))), 1, 1).data;
      sum[0] += px[0]; sum[1] += px[1]; sum[2] += px[2];
      n++;
    }
    return n ? `rgb(${Math.round(sum[0] / n)},${Math.round(sum[1] / n)},${Math.round(sum[2] / n)})` : '#808080';
  })();

  /**
   * One A4 page as a canvas. side:
   *  'all'   colors, cut lines, folds and numbers on one side (single-sided printing)
   *  'front' colors with a margin of color past the cut line, and a thin cut line
   *  'back'  folds and numbers, mirrored so they land behind their faces when the
   *          sheet is printed double-sided and flipped on its long edge
   * foldColor / labelColor: 'auto' (white under dark on the colors, dark on the
   * back; numbers on a white patch) or a CSS color (lines in that color; numbers
   * in that color with no patch).
   */
  function draw(page, dpi = 200, side = 'all', { foldColor = 'auto', labelColor = 'auto' } = {}) {
    const k = dpi / 25.4;
    const back = side === 'back';
    const X = (x) => (back ? A4.w - x : x) * k, Y = (y) => y * k;
    const cv = document.createElement('canvas');
    cv.width = Math.round(A4.w * k);
    cv.height = Math.round(A4.h * k);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.imageSmoothingQuality = 'high';
    // header (never mirrored: it has to stay readable)
    g.fillStyle = '#1a1c2c';
    g.font = `${4 * k}px DotGothic16, sans-serif`;
    g.textBaseline = 'top';
    const which = side === 'all' ? '' : back ? '　うら面' : '　おもて面';
    g.fillText(`${title}　高さ ${heightMM}mm 用　${page + 1}/${lay.pages}${which}`, MARGIN * k, MARGIN * k);
    g.font = `${2.8 * k}px DotGothic16, sans-serif`;
    // say only what is on the paper
    const onBack = folds && labels ? '折り線と番号' : folds ? '折り線' : labels ? '番号' : '';
    const help = {
      all: ['「実際のサイズ（100%）」で印刷。実線で切る', folds && '- - 山折り／-・- 谷折り', labels && '同じ番号どうしが となり'].filter(Boolean).join('／'),
      front: `両面印刷（長い辺でとじる）・実際のサイズ（100%）。細い線で切る。${onBack ? `${onBack}はうら面` : ''}`,
      back: [folds && 'この面から見た折り方：- - 山折り／-・- 谷折り', labels && '同じ番号どうしが となり', '四すみの十字は光に透かすと表と重なる'].filter(Boolean).join('。'),
    }[side];
    g.fillText(help, MARGIN * k, (MARGIN + 6.5) * k);
    // four crosses at mirror-symmetric spots: held to the light they show how well the two sides line up
    if (side !== 'all') {
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.lineWidth = 0.15 * k;
      for (const [x, y] of [[7, 7], [A4.w - 7, 7], [7, A4.h - 7], [A4.w - 7, A4.h - 7]]) {
        g.beginPath();
        g.moveTo(X(x - 1.5), Y(y)); g.lineTo(X(x + 1.5), Y(y));
        g.moveTo(X(x), Y(y - 1.5)); g.lineTo(X(x), Y(y + 1.5));
        g.stroke();
      }
    }
    const seg = (t, kk) => { const p = lay.place[t].pts; return [p[kk], p[(kk + 1) % 3]]; };
    const texOf = (t) => {
      const img = images[m.tex[t]];
      if (!img) return null;
      const iw = img.width, ih = img.height, uv = m.uvs[t];
      const src = [0, 1, 2].map((c) => [uv[2 * c] * iw, (1 - uv[2 * c + 1]) * ih]);
      const M = affine(src, lay.place[t].pts.map((p) => [p[0] * k, p[1] * k]));
      return M ? { img, M } : null;
    };
    const paint = (t, poly) => {
      g.save();
      g.beginPath();
      poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      if (unseen[t]) { g.fillStyle = plain; g.fill(); g.restore(); return; }
      const tx = texOf(t);
      if (!tx) { g.restore(); return; }
      g.clip();
      g.setTransform(...tx.M);
      g.drawImage(tx.img, 0, 0);
      g.restore();
    };
    if (!back) {
      // color a little past every cut line (painted first, faces go on top), so a
      // slightly outside cut shows color rather than white paper
      const bleed = 0.8 * k;   // same on both prints: a shift between the sides shows at the polygon edges anyway
      for (const L of lines) {
        if (L.kind !== 'cut') continue;
        const pl = lay.place[L.t];
        if (!pl || pl.page !== page) continue;
        const [a, b] = seg(L.t, L.k).map((p) => [p[0] * k, p[1] * k]);
        const c = centroid(pl.pts).map((v) => v * k);
        let nx = b[1] - a[1], ny = a[0] - b[0];
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny > 0) { nx = -nx; ny = -ny; }
        const ex = (b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * bleed * 0.5;
        const ey = (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * bleed * 0.5;
        paint(L.t, [[a[0] - ex, a[1] - ey], [b[0] + ex, b[1] + ey], [b[0] + ex + nx * bleed, b[1] + ey + ny * bleed], [a[0] - ex + nx * bleed, a[1] - ey + ny * bleed]]);
      }
      // the faces: their patch of the photo, a hair bigger than the face to hide seams
      for (let t = 0; t < m.tris.length; t++) {
        const pl = lay.place[t];
        if (!pl || pl.page !== page) continue;
        const dst = pl.pts.map((p) => [p[0] * k, p[1] * k]);
        const cx = (dst[0][0] + dst[1][0] + dst[2][0]) / 3, cy = (dst[0][1] + dst[1][1] + dst[2][1]) / 3;
        const grow = 0.45 * k;
        paint(t, dst.map((p) => {
          const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1;
          return [p[0] + (dx / l) * grow, p[1] + (dy / l) * grow];
        }));
      }
    }
    // lines
    g.lineCap = 'round';
    for (const L of lines) {
      const pl = lay.place[L.t];
      if (!pl || pl.page !== page) continue;
      const fold = L.kind !== 'cut';
      if (fold && (!folds || side === 'front')) continue;
      const [a, b] = seg(L.t, L.k);
      g.beginPath();
      g.moveTo(X(a[0]), Y(a[1]));
      g.lineTo(X(b[0]), Y(b[1]));
      if (!fold) {
        g.setLineDash([]);
        if (side === 'all') { g.strokeStyle = '#000'; g.lineWidth = 0.22 * k; }
        else if (side === 'front') { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 0.14 * k; }
        else { g.strokeStyle = '#b8bec6'; g.lineWidth = 0.15 * k; } // just the outline, for finding your way
        g.stroke();
        continue;
      }
      // seen from the back, a mountain fold is a valley fold
      const kind = back ? (L.kind === 'mountain' ? 'valley' : 'mountain') : L.kind;
      const dash = kind === 'mountain' ? [1.6 * k, 1 * k] : [1.6 * k, 0.7 * k, 0.3 * k, 0.7 * k];
      g.setLineDash(dash);
      if (foldColor !== 'auto') {
        g.strokeStyle = foldColor;
        g.lineWidth = (back ? 0.16 : 0.2) * k;
      } else if (!back) {
        // white under dark: shows on any color
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 0.2 * k;
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = 0.12 * k;
      } else {
        g.strokeStyle = 'rgba(0,0,0,.75)';
        g.lineWidth = 0.16 * k;
      }
      g.stroke();
    }
    g.setLineDash([]);
    if (labels && side !== 'front') {
      g.font = `${2.3 * k}px DotGothic16, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const mk of marks) {
        const pl = lay.place[mk.t];
        if (!pl || pl.page !== page) continue;
        const [a, b] = seg(mk.t, mk.k);
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3.5) continue;
        const c = centroid(pl.pts);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const v = [c[0] - mid[0], c[1] - mid[1]], l = Math.hypot(...v) || 1;
        const off = Math.min(1.8, l * 0.45);
        const x = X(mid[0] + (v[0] / l) * off), y = Y(mid[1] + (v[1] / l) * off);
        const txt = String(mk.n);
        if (labelColor === 'auto') {
          const w = g.measureText(txt).width + 0.8 * k;
          g.fillStyle = 'rgba(255,255,255,.85)';
          g.fillRect(x - w / 2, y - 1.4 * k, w, 2.8 * k);
          g.fillStyle = '#1a1c2c';
        } else {
          g.fillStyle = labelColor;
        }
        g.fillText(txt, x, y);
      }
    }
    return cv;
  }

  let cutLen = 0;
  for (const L of lines) if (L.kind === 'cut') { const p = lay.place[L.t].pts; cutLen += Math.hypot(p[L.k][0] - p[(L.k + 1) % 3][0], p[L.k][1] - p[(L.k + 1) % 3][1]); }
  return { pages: lay.pages, pieces: un.pieces.length, faces: m.tris.length, size, scale, open: openEdges(m), draw, mesh: m, cutLen, unseen: unseen.reduce((a, b) => a + b, 0) };
}

function centroidOf(m, t) {
  const [a, b, c] = m.tris[t].map((v) => m.verts[v]);
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
}

// ---------------------------------------------------------------- files

/** Binary STL in millimetres, standing on z = 0, centered. */
export function toSTL(model, heightMM) {
  const P = model.positions, T = P.length / 9;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const s = heightMM / (hi[2] - lo[2] || 1);
  const off = [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]];
  const buf = new ArrayBuffer(84 + 50 * T), dv = new DataView(buf);
  const head = 'lowpoly-zukan STL (mm)';
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, T, true);
  let o = 84;
  for (let t = 0; t < T; t++) {
    const v = [0, 1, 2].map((c) => [0, 1, 2].map((k) => (P[9 * t + 3 * c + k] + off[k]) * s));
    const n = cross(sub(v[1], v[0]), sub(v[2], v[0])), l = len(n) || 1;
    for (const x of [n[0] / l, n[1] / l, n[2] / l]) { dv.setFloat32(o, x, true); o += 4; }
    for (const p of v) for (const x of p) { dv.setFloat32(o, x, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Blob([buf], { type: 'model/stl' });
}

/** A4 PDF with one JPEG per page (prints at exact size). */
export async function toPDF(canvases) {
  const enc = new TextEncoder();
  const parts = [];
  let size = 0;
  const offsets = [];
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, body) => { offsets[n] = size; add(`${n} 0 obj\n`); for (const b of [].concat(body)) add(b); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const W = 595.28, H = 841.89, n = canvases.length;
  const kids = canvases.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  for (let i = 0; i < n; i++) {
    const cv = canvases[i];
    const jpg = new Uint8Array(await (await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92))).arrayBuffer());
    const p = 3 + 3 * i;
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`);
    obj(p + 1, [`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream']);
    obj(p + 2, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  }
  const xref = size, count = 3 + 3 * n;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) x += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  add(x);
  add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
