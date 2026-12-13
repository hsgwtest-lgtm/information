// recon.js — photos taken around an object → low-poly textured mesh.
//
// 1. Each photo gives a silhouette (mask) and a camera direction (from the
//    phone's motion sensor, or evenly spaced when there is no sensor).
// 2. A signed distance field per silhouette is projected into a 3D grid; a
//    grid point is kept when it falls inside (almost) every silhouette
//    (visual hull, weak-perspective cameras, object height = 1).
// 3. Surface nets turn the field into a mesh, meshoptimizer cuts it down to a
//    few hundred triangles, and every triangle takes its colors from the photo
//    that sees it best.
//
// Pure JavaScript without DOM access: the app and the node tests share it.

const BIG = 1e20;
export const DEG = Math.PI / 180;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (a) => [-a[0], -a[1], -a[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---------------------------------------------------------------- cameras

/**
 * Camera axes in the earth frame from a DeviceOrientation reading.
 * r = image right, u = image up, f = viewing direction of the back camera.
 * screenAngle is window.orientation (0, 90, -90, 180) of the shown UI.
 */
export function basisFromOrientation(alpha, beta, gamma, screenAngle = 0) {
  const a = (alpha || 0) * DEG, b = (beta || 0) * DEG, g = (gamma || 0) * DEG;
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  // R = Rz(alpha) Rx(beta) Ry(gamma); its columns are the device axes.
  const X = [cA * cG - sA * sB * sG, sA * cG + cA * sB * sG, -cB * sG];
  const Y = [-sA * cB, cA * cB, sB];
  const Z = [cA * sG + sA * sB * cG, sA * sG - cA * sB * cG, cB * cG];
  const f = neg(Z);
  let ang = Math.round((screenAngle || 0) / 90) * 90;
  ang = ((ang % 360) + 360) % 360;
  let r = X, u = Y;
  if (ang === 90) { r = neg(Y); u = X; }        // turned counterclockwise
  else if (ang === 270) { r = Y; u = neg(X); }  // turned clockwise
  else if (ang === 180) { r = neg(X); u = neg(Y); }
  return { r, u, f };
}

/** Camera axes for a level camera looking along heading yawDeg (0 = +Y, 90 = +X). */
export function basisFromYaw(yawDeg, pitchDeg = 0) {
  const y = yawDeg * DEG, p = pitchDeg * DEG;
  const f = [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)];
  const r = [Math.cos(y), -Math.sin(y), 0];
  return { r, u: cross(r, f), f };
}

export const yawOf = (basis) => Math.atan2(basis.f[0], basis.f[1]) / DEG;
export const pitchOf = (basis) => Math.asin(clamp(basis.f[2], -1, 1)) / DEG;
export const wrapDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

/**
 * Focal length in pixels for a frame from the phone's main (26 mm equivalent)
 * camera: about 67° across the long side of its 4:3 sensor. Square and 16:9
 * streams are crops of that sensor, so the larger of the two estimates holds.
 */
export const focalFor = (W, H) => Math.max(Math.min(W, H), 0.755 * Math.max(W, H));

// ------------------------------------------------------- distance fields

function edt1d(f, d, v, z, n) {
  let k = 0;
  v[0] = 0; z[0] = -BIG; z[1] = BIG;
  for (let q = 1; q < n; q++) {
    let p = v[k];
    let s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p);
    while (s <= z[k]) {
      k--;
      p = v[k];
      s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p);
    }
    k++;
    v[k] = q; z[k] = s; z[k + 1] = BIG;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    d[q] = (q - p) * (q - p) + f[p];
  }
}

/** In-place squared Euclidean distance transform (Felzenszwalb–Huttenlocher). */
function edt2d(grid, W, H) {
  const n = Math.max(W, H);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = grid[y * W + x];
    edt1d(f, d, v, z, H);
    for (let y = 0; y < H; y++) grid[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let x = 0; x < W; x++) f[x] = grid[o + x];
    edt1d(f, d, v, z, W);
    for (let x = 0; x < W; x++) grid[o + x] = d[x];
  }
}

/** Signed distance in pixels: positive inside the mask, negative outside. */
export function signedDistance(mask, W, H) {
  const toBg = new Float64Array(W * H), toFg = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (mask[i]) { toBg[i] = BIG; toFg[i] = 0; } else { toBg[i] = 0; toFg[i] = BIG; }
  }
  edt2d(toBg, W, H);
  edt2d(toFg, W, H);
  const sd = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    sd[i] = mask[i] ? Math.min(Math.sqrt(toBg[i]), 1e6) - 0.5 : -(Math.min(Math.sqrt(toFg[i]), 1e6) - 0.5);
  }
  return sd;
}

/** Bilinear lookup of a view's SDF at pixel position (px, py); outside the image it keeps falling off. */
export function sampleSDF(view, px, py) {
  const W = view.W, H = view.H, sd = view.sdf;
  let x = px - 0.5, y = py - 0.5, ex = 0, ey = 0;
  if (x < 0) { ex = -x; x = 0; } else if (x > W - 1) { ex = x - (W - 1); x = W - 1; }
  if (y < 0) { ey = -y; y = 0; } else if (y > H - 1) { ey = y - (H - 1); y = H - 1; }
  const xi = Math.min(W - 2, x | 0), yi = Math.min(H - 2, y | 0);
  const fx = x - xi, fy = y - yi, i = yi * W + xi;
  const val = (sd[i] * (1 - fx) + sd[i + 1] * fx) * (1 - fy) + (sd[i + W] * (1 - fx) + sd[i + W + 1] * fx) * fy;
  return ex || ey ? val - Math.hypot(ex, ey) : val;
}

// ----------------------------------------------------------------- views

/**
 * One photo's silhouette plus camera axes → a view the carver can use.
 * The object's height in the photo defines 1 world unit (s = pixels per unit),
 * so walking closer or farther between shots does not change the result.
 */
export function prepareView(mask, W, H, basis, opts = {}) {
  let x0 = W, x1 = -1, y0 = H, y1 = -1, area = 0;
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let x = 0; x < W; x++) {
      if (!mask[o + x]) continue;
      area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (area < 16) return null;
  const h = y1 - y0 + 1, w = x1 - x0 + 1;
  const v = {
    W, H, basis, mask, area,
    sdf: signedDistance(mask, W, H),
    cx: (x0 + x1 + 1) / 2,
    cy: (y0 + y1 + 1) / 2,
    s: h,
    halfW: w / (2 * h),
    bbox: [x0, y0, x1 + 1, y1 + 1],
    clippedV: y0 === 0 || y1 === H - 1,
    clipped: x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1,
  };
  if (opts.focal) {
    // Pinhole camera: the object's center lies on the ray through the middle of
    // its outline, at a distance d that calibrate() works out.
    v.persp = true;
    v.F = opts.focal;
    v.ox = 0;
    v.oy = 0;
    const { r, u, f } = basis;
    const a = (v.cx - W / 2) / v.F, b = -(v.cy - H / 2) / v.F;
    const q = [f[0] + a * r[0] + b * u[0], f[1] + a * r[1] + b * u[1], f[2] + a * r[2] + b * u[2]];
    const l = Math.hypot(q[0], q[1], q[2]);
    v.dir = [q[0] / l, q[1] / l, q[2] / l];
    v.d = v.F / v.s;
    setCam(v);
  }
  return v;
}

function setCam(v) { v.c = [-v.d * v.dir[0], -v.d * v.dir[1], -v.d * v.dir[2]]; }

/** Pixel position (and depth along the view) of a 3D point in a view. */
export function project(v, X) {
  const { r, u, f } = v.basis;
  if (!v.persp) return [v.cx + v.s * dot(X, r), v.cy - v.s * dot(X, u), dot(X, f)];
  const x = X[0] - v.c[0], y = X[1] - v.c[1], z = X[2] - v.c[2];
  const zc = x * f[0] + y * f[1] + z * f[2];
  return [
    v.W / 2 + v.ox + (v.F * (x * r[0] + y * r[1] + z * r[2])) / zc,
    v.H / 2 + v.oy - (v.F * (x * u[0] + y * u[1] + z * u[2])) / zc,
    zc,
  ];
}

/** Views whose object runs off the top or bottom get the median scale of the others. */
function fixClippedScales(views) {
  const good = views.filter((v) => !v.clippedV).map((v) => v.s).sort((a, b) => a - b);
  if (!good.length) return;
  const med = good[good.length >> 1];
  for (const v of views) {
    if (v.clippedV) { v.halfW = (v.halfW * v.s) / med; v.s = med; }
  }
}

// ------------------------------------------------------------ carving

function evalGrid(views, origin, cell, nx, ny, nz, tol, dil) {
  const F = new Float32Array(nx * ny * nz);
  const nv = views.length;
  const k = Math.min(tol, nv - 1);
  const best = new Float64Array(k + 1);
  const P = views.map((v) => {
    const { r, u, f } = v.basis, s = v.s;
    if (v.persp) {
      const o = [origin[0] - v.c[0], origin[1] - v.c[1], origin[2] - v.c[2]];
      return {
        v, persp: true, k: v.F, cx: v.W / 2 + v.ox, cy: v.H / 2 + v.oy, zmin: 0.1 * v.d,
        a0: dot(o, r), ax: cell * r[0], ay: cell * r[1], az: cell * r[2],
        b0: dot(o, u), bx: cell * u[0], by: cell * u[1], bz: cell * u[2],
        z0: dot(o, f), zx: cell * f[0], zy: cell * f[1], zz: cell * f[2],
      };
    }
    return {
      v, inv: 1 / s,
      px0: v.cx + s * dot(origin, r), pxx: s * cell * r[0], pxy: s * cell * r[1], pxz: s * cell * r[2],
      py0: v.cy - s * dot(origin, u), pyx: -s * cell * u[0], pyy: -s * cell * u[1], pyz: -s * cell * u[2],
    };
  });
  let idx = 0;
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, idx++) {
        best.fill(BIG);
        for (let i = 0; i < nv; i++) {
          const p = P[i];
          let phi;
          if (p.persp) {
            const zc = p.z0 + p.zx * x + p.zy * y + p.zz * z;
            if (zc < p.zmin) phi = -1;
            else {
              const px = p.cx + (p.k * (p.a0 + p.ax * x + p.ay * y + p.az * z)) / zc;
              const py = p.cy - (p.k * (p.b0 + p.bx * x + p.by * y + p.bz * z)) / zc;
              phi = (sampleSDF(p.v, px, py) * zc) / p.k;
            }
          } else {
            const px = p.px0 + p.pxx * x + p.pxy * y + p.pxz * z;
            const py = p.py0 + p.pyx * x + p.pyy * y + p.pyz * z;
            phi = sampleSDF(p.v, px, py) * p.inv;
          }
          if (phi < best[k]) {
            let j = k;
            while (j > 0 && best[j - 1] > phi) { best[j] = best[j - 1]; j--; }
            best[j] = phi;
          }
        }
        let val = best[k] + dil;
        if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) val = Math.min(val, -cell);
        F[idx] = val;
      }
    }
  }
  return F;
}

/**
 * Visual hull of the views as a high-resolution triangle mesh.
 * opts.res: grid cells along the longest side; opts.tolerance: how many photos
 * may disagree about a point; opts.dilate: extra thickness in world units.
 */
/** Photos taken looking down steeply (a shot from above) cannot use the height rule. */
export const isSteep = (v) => Math.abs(pitchOf(v.basis)) > 50;

/**
 * Fit a steep view's scale and center to the hull of the side views:
 * project the hull points and match their extent to the silhouette's box.
 */
function alignToHull(v, pts, margin) {
  const { r, u } = v.basis;
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const p of pts) {
    const a = dot(p, r), b = dot(p, u);
    if (a < a0) a0 = a; if (a > a1) a1 = a;
    if (b < b0) b0 = b; if (b > b1) b1 = b;
  }
  a0 -= margin; a1 += margin; b0 -= margin; b1 += margin;
  const [x0, y0, x1, y1] = v.bbox;
  const s = ((x1 - x0) / (a1 - a0) + (y1 - y0) / (b1 - b0)) / 2;
  v.s = s;
  v.cx = (x0 + x1) / 2 - (s * (a0 + a1)) / 2;
  v.cy = (y0 + y1) / 2 + (s * (b0 + b1)) / 2;
}

/**
 * Pinhole views: the phone knows which way each photo looked, but not how far
 * away it stood. Start from "the object looks equally tall in level shots" (or
 * "you kept your distance" when looking down), then let every photo move its
 * camera along its ray and shift slightly until the shape carved by all the
 * OTHER photos fills its own outline exactly.
 */
export function calibrate(views, iterations = 6) {
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const isLevel = (v) => Math.abs(pitchOf(v.basis)) <= 30 && !v.clippedV;
  const level = views.filter(isLevel);
  const useLevel = level.length >= 3;
  const D = med((useLevel ? level : views).map((v) => v.F / v.s));
  for (const v of views) {
    v.d = useLevel && isLevel(v) ? v.F / v.s : D;
    v.ox = 0; v.oy = 0;
    setCam(v);
  }
  const half = Math.max(...views.map((v) => (Math.max(v.bbox[2] - v.bbox[0], v.bbox[3] - v.bbox[1]) * v.d) / v.F)) * 0.8 + 0.1;
  const n = 30, cc = (2 * half) / (n - 1), N = n * n * n, nv = views.length;
  const min1 = new Float32Array(N), min2 = new Float32Array(N), arg = new Int16Array(N);
  for (let it = 0; it < iterations; it++) {
    // smallest and second smallest signed distance per grid point, and which photo gave the smallest
    min1.fill(1e9); min2.fill(1e9);
    views.forEach((v, i) => {
      const F = evalGrid([v], [-half, -half, -half], cc, n, n, n, 0, 0.004);
      for (let j = 0; j < N; j++) {
        const p = F[j];
        if (p < min1[j]) { min2[j] = min1[j]; min1[j] = p; arg[j] = i; }
        else if (p < min2[j]) min2[j] = p;
      }
    });
    views.forEach((v, i) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, cnt = 0;
      for (let j = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
        if ((arg[j] === i ? min2[j] : min1[j]) <= 0) continue;
        const [px, py, zc] = project(v, [-half + x * cc, -half + y * cc, -half + z * cc]);
        if (zc <= 0) continue;
        const m = (v.F * cc) / (2 * zc);
        if (px - m < x0) x0 = px - m; if (px + m > x1) x1 = px + m;
        if (py - m < y0) y0 = py - m; if (py + m > y1) y1 = py + m;
        cnt++;
      }
      if (cnt < 8) return;
      const [bx0, by0, bx1, by1] = v.bbox;
      const ratio = clamp(Math.sqrt(((x1 - x0) / (bx1 - bx0)) * ((y1 - y0) / (by1 - by0))), 0.7, 1.4);
      v.d *= ratio ** 0.7;
      v.ox += 0.6 * ((bx0 + bx1) / 2 - (x0 + x1) / 2);
      v.oy += 0.6 * ((by0 + by1) / 2 - (y0 + y1) / 2);
    });
    const k = D / med(views.map((v) => v.d));
    for (const v of views) { v.d *= k; setCam(v); }
  }
  for (const v of views) v.halfW = ((v.bbox[2] - v.bbox[0]) * v.d) / (2 * v.F);
}

export function reconstruct(views, opts = {}) {
  views = views.filter(Boolean);
  if (views.length < 2) throw new Error('写真が足りません（2枚以上必要です）');
  const persp = views.every((v) => v.persp);
  if (persp && !opts.calibrated) calibrate(views);
  let side = persp ? views : views.filter((v) => !isSteep(v));
  let steep = persp ? [] : views.filter(isSteep);
  if (side.length < 2) { side = views; steep = []; }
  if (!persp) fixClippedScales(side);
  const res = opts.res ?? 72;
  const dil = opts.dilate ?? 0.01;
  const tolFor = (n) => clamp(Math.round(opts.tolerance ?? 0), 0, Math.max(0, n - 3));

  // Coarse pass in a generous cube to find where the object is (side views only).
  const maxHalf = Math.max(0.5, ...side.map((v) => v.halfW));
  const B = maxHalf * 1.35 + 0.15;
  const cn = 40, cc = (2 * B) / (cn - 1);
  const corigin = [-B, -B, -B];
  const C = evalGrid(side, corigin, cc, cn, cn, cn, tolFor(side.length), dil);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const pts = [];
  for (let z = 0, i = 0; z < cn; z++) for (let y = 0; y < cn; y++) for (let x = 0; x < cn; x++, i++) {
    if (C[i] <= 0) continue;
    const p = [corigin[0] + x * cc, corigin[1] + y * cc, corigin[2] + z * cc];
    pts.push(p);
    for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
  }
  if (!pts.length) throw new Error('形を作れませんでした。写真の向きや切り抜きを確認してください');
  for (const v of steep) alignToHull(v, pts, cc / 2);
  views = side.concat(steep);
  const tol = tolFor(views.length);

  // Fine pass only around the object.
  for (let a = 0; a < 3; a++) { lo[a] = Math.max(-B, lo[a] - 1.5 * cc); hi[a] = Math.min(B, hi[a] + 1.5 * cc); }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const cell = ext / res;
  const n = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / cell) + 3);
  const origin = [lo[0] - cell, lo[1] - cell, lo[2] - cell];
  const F = evalGrid(views, origin, cell, n[0], n[1], n[2], tol, dil);
  const mesh = surfaceNets(F, n[0], n[1], n[2], origin, cell);
  if (mesh.indices.length < 12) throw new Error('形を作れませんでした。写真の向きや切り抜きを確認してください');
  return mesh;
}

// -------------------------------------------------------- surface nets

const CORNER = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Naive surface nets on a scalar grid (inside where F > 0). Outward-facing CCW triangles. */
export function surfaceNets(F, nx, ny, nz, origin, cell) {
  const sy = nx, sz = nx * ny;
  const cOff = CORNER.map(([x, y, z]) => x + y * sy + z * sz);
  const cy = nx - 1, cz = (nx - 1) * (ny - 1);
  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const pos = [];
  const val = new Float64Array(8);
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const g = x + y * sy + z * sz;
        let m = 0;
        for (let c = 0; c < 8; c++) { const v = F[g + cOff[c]]; val[c] = v; if (v > 0) m |= 1 << c; }
        if (m === 0 || m === 255) continue;
        let ax = 0, ay = 0, az = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = EDGES[e][0], b = EDGES[e][1];
          const va = val[a], vb = val[b];
          if ((va > 0) === (vb > 0)) continue;
          const t = va / (va - vb);
          const pa = CORNER[a], pb = CORNER[b];
          ax += pa[0] + t * (pb[0] - pa[0]);
          ay += pa[1] + t * (pb[1] - pa[1]);
          az += pa[2] + t * (pb[2] - pa[2]);
          cnt++;
        }
        cellVert[x + y * cy + z * cz] = pos.length / 3;
        pos.push(origin[0] + (x + ax / cnt) * cell, origin[1] + (y + ay / cnt) * cell, origin[2] + (z + az / cnt) * cell);
      }
    }
  }
  const P = pos;
  const tris = [];
  const quad = (v0, v1, v2, v3, dir) => {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    const p = (v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
    const p0 = p(v0), p1 = p(v1), p2 = p(v2), p3 = p(v3);
    const d02 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const d13 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
    const nrm = cross(d02, d13);
    if (dot(nrm, dir) < 0) { const t = v1; v1 = v3; v3 = t; }
    if (dot(d02, d02) <= dot(d13, d13)) tris.push(v0, v1, v2, v0, v2, v3);
    else tris.push(v1, v2, v3, v1, v3, v0);
  };
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const ci = x + y * cy + z * cz;
        if (cellVert[ci] < 0) continue;
        const g = x + y * sy + z * sz;
        const in0 = F[g] > 0;
        if (y > 0 && z > 0 && in0 !== F[g + 1] > 0) {
          quad(cellVert[ci], cellVert[ci - cy], cellVert[ci - cy - cz], cellVert[ci - cz], [in0 ? 1 : -1, 0, 0]);
        }
        if (x > 0 && z > 0 && in0 !== F[g + sy] > 0) {
          quad(cellVert[ci], cellVert[ci - 1], cellVert[ci - 1 - cz], cellVert[ci - cz], [0, in0 ? 1 : -1, 0]);
        }
        if (x > 0 && y > 0 && in0 !== F[g + sz] > 0) {
          quad(cellVert[ci], cellVert[ci - 1], cellVert[ci - 1 - cy], cellVert[ci - cy], [0, 0, in0 ? 1 : -1]);
        }
      }
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(tris) };
}

// ------------------------------------------------------- simplification

/** Cut the mesh down to about targetTris triangles with meshoptimizer. */
export function simplifyMesh(mesh, targetTris, Meshopt, opts = {}) {
  const target = Math.max(8, Math.round(targetTris)) * 3;
  let indices = mesh.indices;
  if (indices.length > target) {
    // plain edge collapses keep large flat faces and crisp corners (the low-poly look)
    const flags = opts.regularize === true ? ['Regularize'] : [];
    let [out] = Meshopt.simplify(mesh.indices, mesh.positions, 3, target, 1.0, flags);
    if (out.length > target * 1.3) {
      const [sl] = Meshopt.simplifySloppy(mesh.indices, mesh.positions, 3, null, target, 1.0);
      if (sl.length >= 12) out = sl;
    }
    indices = out;
  }
  // compact + drop degenerate triangles
  const src = mesh.positions;
  const remap = new Int32Array(src.length / 3).fill(-1);
  const pos = [], idx = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    if (a === b || b === c || a === c) continue;
    for (const v of [a, b, c]) {
      if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(src[3 * v], src[3 * v + 1], src[3 * v + 2]); }
      idx.push(remap[v]);
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

export function signedVolume(mesh) {
  const P = mesh.positions, I = mesh.indices;
  let vol = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1])
      - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c])
      + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  return vol / 6;
}

// ----------------------------------------------------- photo projection

function rasterDepth(P, I, view, zres) {
  const k = zres / Math.max(view.W, view.H);
  const ZW = Math.max(2, Math.round(view.W * k)), ZH = Math.max(2, Math.round(view.H * k));
  const zb = new Float32Array(ZW * ZH).fill(BIG);
  const nV = P.length / 3;
  const sx = new Float32Array(nV), sy = new Float32Array(nV), sd = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const [px, py, z] = project(view, [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
    sx[i] = px * k;
    sy[i] = py * k;
    sd[i] = z;
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(ZW - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(ZH - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let py = minY; py <= maxY; py++) {
      const cyp = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const cxp = px + 0.5;
        const w0 = ((x1 - cxp) * (y2 - cyp) - (x2 - cxp) * (y1 - cyp)) / area;
        const w1 = ((x2 - cxp) * (y0 - cyp) - (x0 - cxp) * (y2 - cyp)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const d = w0 * sd[a] + w1 * sd[b] + w2 * sd[c];
        const o = py * ZW + px;
        if (d < zb[o]) zb[o] = d;
      }
    }
  }
  return { zb, ZW, ZH, k };
}

/**
 * Choose a photo for every triangle and compute texture coordinates.
 * Returns non-indexed positions/uvs sorted into groups, one group per photo.
 */
export function projectViews(mesh, views, opts = {}) {
  const P = mesh.positions, I = mesh.indices;
  const T = I.length / 3, nv = views.length;
  const eps = opts.depthEps ?? 0.03;
  const fn = new Float32Array(T * 3), fc = new Float32Array(T * 3);
  const vx = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
  for (let t = 0; t < T; t++) {
    const A = vx(I[3 * t]), B = vx(I[3 * t + 1]), C = vx(I[3 * t + 2]);
    const n = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    fn.set([n[0] / l, n[1] / l, n[2] / l], 3 * t);
    fc.set([(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3], 3 * t);
  }

  const score = new Float32Array(T * nv), facing = new Float32Array(T * nv);
  for (let i = 0; i < nv; i++) {
    const v = views[i], { f } = v.basis;
    const Z = rasterDepth(P, I, v, opts.zres ?? 160);
    for (let t = 0; t < T; t++) {
      const n = [fn[3 * t], fn[3 * t + 1], fn[3 * t + 2]];
      const fac = -dot(n, f);
      facing[t * nv + i] = fac;
      if (fac <= 0.02) continue;
      const c = [fc[3 * t], fc[3 * t + 1], fc[3 * t + 2]];
      // sample the centroid and three points halfway to the corners
      let vis = 0;
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        let q = c;
        if (sIdx > 0) { const V = vx(I[3 * t + sIdx - 1]); q = [(c[0] + V[0]) / 2, (c[1] + V[1]) / 2, (c[2] + V[2]) / 2]; }
        const [qx0, qy0, qz] = project(v, q);
        const ix = Math.floor(qx0 * Z.k), iy = Math.floor(qy0 * Z.k);
        if (ix < 0 || iy < 0 || ix >= Z.ZW || iy >= Z.ZH) continue;
        if (qz <= Z.zb[iy * Z.ZW + ix] + eps) vis++;
      }
      const [px, py] = project(v, c);
      const inside = sampleSDF(v, px, py) > -2 ? 1 : 0.6;
      score[t * nv + i] = fac * (0.08 + 0.92 * (vis / 4)) * inside;
    }
  }

  const view = new Int32Array(T);
  for (let t = 0; t < T; t++) {
    let best = -1, bs = 0;
    for (let i = 0; i < nv; i++) if (score[t * nv + i] > bs) { bs = score[t * nv + i]; best = i; }
    if (best < 0) {
      bs = -Infinity;
      for (let i = 0; i < nv; i++) if (facing[t * nv + i] > bs) { bs = facing[t * nv + i]; best = i; }
    }
    view[t] = best;
  }

  // Calm down speckles: follow the neighbors' photo when it sees the face almost as well.
  const nbr = faceNeighbors(I, P.length / 3);
  for (let it = 0; it < 2; it++) {
    const next = view.slice();
    for (let t = 0; t < T; t++) {
      const cnt = new Map();
      for (const o of nbr[t]) cnt.set(view[o], (cnt.get(view[o]) || 0) + 1);
      let m = -1, mc = 0;
      for (const [k, c] of cnt) if (c > mc) { mc = c; m = k; }
      if (m >= 0 && m !== view[t] && mc >= 2 && score[t * nv + m] >= 0.7 * score[t * nv + view[t]]) next[t] = m;
    }
    view.set(next);
  }

  // Build output, grouped by photo.
  const order = Array.from({ length: T }, (_, t) => t).sort((a, b) => view[a] - view[b] || a - b);
  const positions = new Float32Array(T * 9), uvs = new Float32Array(T * 6);
  const groups = [];
  let cur = -1;
  for (let k = 0; k < T; k++) {
    const t = order[k], i = view[t], v = views[i];
    if (i !== cur) { groups.push({ start: k * 3, count: 0, view: i }); cur = i; }
    groups[groups.length - 1].count += 3;
    for (let c = 0; c < 3; c++) {
      const X = vx(I[3 * t + c]);
      positions.set(X, (k * 3 + c) * 3);
      const [px, py] = project(v, X);
      uvs[(k * 3 + c) * 2] = clamp(px / v.W, 0, 1);
      uvs[(k * 3 + c) * 2 + 1] = clamp(1 - py / v.H, 0, 1);
    }
  }
  // center on the origin
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let a = 0; a < 3; a++) {
    if (positions[i + a] < lo[a]) lo[a] = positions[i + a];
    if (positions[i + a] > hi[a]) hi[a] = positions[i + a];
  }
  const ctr = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  for (let i = 0; i < positions.length; i += 3) for (let a = 0; a < 3; a++) positions[i + a] -= ctr[a];
  return { positions, uvs, groups, center: ctr, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] };
}

function faceNeighbors(I, nV) {
  const T = I.length / 3;
  const edge = new Map();
  const nbr = Array.from({ length: T }, () => []);
  for (let t = 0; t < T; t++) {
    for (let e = 0; e < 3; e++) {
      const a = I[3 * t + e], b = I[3 * t + ((e + 1) % 3)];
      const key = a < b ? a * nV + b : b * nV + a;
      const o = edge.get(key);
      if (o === undefined) edge.set(key, t);
      else { nbr[t].push(o); nbr[o].push(t); }
    }
  }
  return nbr;
}

/** Whole pipeline: masks + camera axes → textured low-poly groups (views must not contain nulls). */
export function buildModel(views, Meshopt, params = {}) {
  if (views.some((v) => !v)) throw new Error('使えない写真が混ざっています');
  const hi = reconstruct(views, { res: params.res ?? 72, tolerance: params.tolerance ?? 0, dilate: params.dilate ?? 0.012, calibrated: params.calibrated });
  const low = simplifyMesh(hi, params.faces ?? 300, Meshopt, { regularize: params.regularize });
  if (signedVolume(low) < 0) {
    for (let t = 0; t < low.indices.length; t += 3) { const a = low.indices[t + 1]; low.indices[t + 1] = low.indices[t + 2]; low.indices[t + 2] = a; }
  }
  const out = projectViews(low, views, params);
  out.triangles = low.indices.length / 3;
  out.hiTriangles = hi.indices.length / 3;
  return out;
}
