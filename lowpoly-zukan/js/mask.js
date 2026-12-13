// mask.js — segmentation output → one clean silhouette.

/** Bilinear resample of a probability map (mw×mh) to W×H. */
export function resample(prob, mw, mh, W, H) {
  if (mw === W && mh === H) return prob;
  const out = new Float32Array(W * H);
  const sx = mw / W, sy = mh / H;
  for (let y = 0; y < H; y++) {
    const fy = Math.min(mh - 1, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(mh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(mw - 1, Math.max(0, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(mw - 1, x0 + 1), tx = fx - x0;
      const a = prob[y0 * mw + x0] * (1 - tx) + prob[y0 * mw + x1] * tx;
      const b = prob[y1 * mw + x0] * (1 - tx) + prob[y1 * mw + x1] * tx;
      out[y * W + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

function label(bin, W, H, value) {
  // 4-connected components of pixels equal to value; returns {lab, sizes, touches}
  const lab = new Int32Array(W * H).fill(-1);
  const sizes = [], touches = [];
  const q = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (bin[s] !== value || lab[s] >= 0) continue;
    const id = sizes.length;
    let head = 0, tail = 0, n = 0, edge = false;
    q[tail++] = s; lab[s] = id;
    while (head < tail) {
      const p = q[head++]; n++;
      const x = p % W, y = (p / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
      if (x > 0 && bin[p - 1] === value && lab[p - 1] < 0) { lab[p - 1] = id; q[tail++] = p - 1; }
      if (x < W - 1 && bin[p + 1] === value && lab[p + 1] < 0) { lab[p + 1] = id; q[tail++] = p + 1; }
      if (y > 0 && bin[p - W] === value && lab[p - W] < 0) { lab[p - W] = id; q[tail++] = p - W; }
      if (y < H - 1 && bin[p + W] === value && lab[p + W] < 0) { lab[p + W] = id; q[tail++] = p + W; }
    }
    sizes.push(n); touches.push(edge);
  }
  return { lab, sizes, touches };
}

/**
 * Threshold, keep the part the user pointed at, fill small holes.
 * seeds: [{x, y, mode}] in 0..1 image coordinates, mode 1 = object, 2 = background.
 */
export function cleanMask(prob, W, H, seeds) {
  const pos = seeds.filter((s) => s.mode !== 2);
  let bin = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) bin[i] = prob[i] >= 0.5 ? 1 : 0;
  const at = (s) => Math.min(H - 1, Math.max(0, Math.round(s.y * H - 0.5))) * W + Math.min(W - 1, Math.max(0, Math.round(s.x * W - 0.5)));

  // If every positive point landed in "background" while most of the frame is
  // "object", the model answered the other way round.
  if (pos.length) {
    const hit = pos.reduce((a, s) => a + prob[at(s)], 0) / pos.length;
    let fg = 0;
    for (let i = 0; i < W * H; i++) fg += bin[i];
    if (hit < 0.5 && fg > 0.6 * W * H) for (let i = 0; i < W * H; i++) bin[i] ^= 1;
  }

  const { lab, sizes } = label(bin, W, H, 1);
  if (!sizes.length) return bin;
  const keep = new Set();
  for (const s of pos) {
    // nearest object pixel within a small radius of the tap
    const cx = Math.round(s.x * W - 0.5), cy = Math.round(s.y * H - 0.5);
    let found = -1;
    for (let r = 0; r <= 6 && found < 0; r++) {
      for (let dy = -r; dy <= r && found < 0; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const l = lab[y * W + x];
        if (l >= 0) { found = l; break; }
      }
    }
    if (found >= 0) keep.add(found);
  }
  if (!keep.size) {
    let best = 0;
    for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
    keep.add(best);
  }
  let area = 0;
  for (let i = 0; i < W * H; i++) { bin[i] = keep.has(lab[i]) ? 1 : 0; area += bin[i]; }

  // fill holes that do not reach the border and are small next to the object
  const bg = label(bin, W, H, 0);
  for (let i = 0; i < W * H; i++) {
    const l = bg.lab[i];
    if (l >= 0 && !bg.touches[l] && bg.sizes[l] < 0.04 * area) bin[i] = 1;
  }
  return bin;
}

export function maskArea(mask) {
  let n = 0;
  for (let i = 0; i < mask.length; i++) n += mask[i];
  return n;
}

export function maskBBox(mask, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mask[y * W + x]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

export function packBits(mask) {
  const out = new Uint8Array(Math.ceil(mask.length / 8));
  for (let i = 0; i < mask.length; i++) if (mask[i]) out[i >> 3] |= 1 << (i & 7);
  return out;
}

export function unpackBits(bits, n) {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bits[i >> 3] >> (i & 7)) & 1;
  return out;
}
