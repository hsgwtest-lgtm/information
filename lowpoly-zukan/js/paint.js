// paint.js — colors: background fill for textures, object color, pop backgrounds.

/**
 * Push–pull fill: pixels outside the object take the colors of the nearest
 * object pixels, so faces near the outline never show the street behind.
 * rgba: Uint8ClampedArray (modified in place), alpha: 0..1 per pixel.
 */
export function fillOutside(rgba, alpha, W, H) {
  const levels = [];
  let w = W, h = H;
  let C = new Float32Array(w * h * 3), A = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i];
    A[i] = a;
    C[3 * i] = rgba[4 * i] * a; C[3 * i + 1] = rgba[4 * i + 1] * a; C[3 * i + 2] = rgba[4 * i + 2] * a;
  }
  levels.push({ w, h, C, A });
  while (w > 1 || h > 1) {
    const nw = Math.max(1, Math.ceil(w / 2)), nh = Math.max(1, Math.ceil(h / 2));
    const nC = new Float32Array(nw * nh * 3), nA = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      let a = 0, r = 0, g = 0, b = 0, n = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = 2 * x + dx, sy = 2 * y + dy;
        if (sx >= w || sy >= h) continue;
        const s = sy * w + sx;
        a += A[s]; r += C[3 * s]; g += C[3 * s + 1]; b += C[3 * s + 2]; n++;
      }
      const o = y * nw + x;
      nA[o] = a / n; nC[3 * o] = r / n; nC[3 * o + 1] = g / n; nC[3 * o + 2] = b / n;
    }
    w = nw; h = nh; C = nC; A = nA;
    levels.push({ w, h, C, A });
  }
  // coarsest: average object color
  let top = levels[levels.length - 1];
  let F = new Float32Array(3);
  if (top.A[0] > 1e-6) { F[0] = top.C[0] / top.A[0]; F[1] = top.C[1] / top.A[0]; F[2] = top.C[2] / top.A[0]; }
  else F.fill(128);
  let fw = 1, fh = 1;
  for (let l = levels.length - 2; l >= 0; l--) {
    const { w: lw, h: lh, C: lC, A: lA } = levels[l];
    const nF = new Float32Array(lw * lh * 3);
    for (let y = 0; y < lh; y++) {
      const py = Math.min(fh - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
      const y0 = Math.floor(py), y1 = Math.min(fh - 1, y0 + 1), ty = py - y0;
      for (let x = 0; x < lw; x++) {
        const px = Math.min(fw - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
        const x0 = Math.floor(px), x1 = Math.min(fw - 1, x0 + 1), tx = px - x0;
        const o = y * lw + x, a = Math.min(1, lA[o]);
        for (let c = 0; c < 3; c++) {
          const up = (F[3 * (y0 * fw + x0) + c] * (1 - tx) + F[3 * (y0 * fw + x1) + c] * tx) * (1 - ty)
            + (F[3 * (y1 * fw + x0) + c] * (1 - tx) + F[3 * (y1 * fw + x1) + c] * tx) * ty;
          nF[3 * o + c] = lC[3 * o + c] + (1 - a) * up;
        }
      }
    }
    F = nF; fw = lw; fh = lh;
  }
  for (let i = 0; i < W * H; i++) {
    if (alpha[i] >= 0.999) continue;
    rgba[4 * i] = F[3 * i]; rgba[4 * i + 1] = F[3 * i + 1]; rgba[4 * i + 2] = F[3 * i + 2]; rgba[4 * i + 3] = 255;
  }
}

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

/** Average color of the object (circular mean of hue weighted by saturation). */
export function objectColor(rgba, mask, W, H) {
  let n = 0, r = 0, g = 0, b = 0, hx = 0, hy = 0, sw = 0, sat = 0;
  for (let i = 0; i < W * H; i++) {
    if (!mask[i]) continue;
    const R = rgba[4 * i], G = rgba[4 * i + 1], B = rgba[4 * i + 2];
    r += R; g += G; b += B; n++;
    const [h, s, l] = rgb2hsl(R, G, B);
    const w = s * (1 - Math.abs(2 * l - 1));
    hx += Math.cos((h * Math.PI) / 180) * w; hy += Math.sin((h * Math.PI) / 180) * w; sw += w; sat += s;
  }
  if (!n) return { h: 0, s: 0, l: 0.5 };
  const [, , l] = rgb2hsl(r / n, g / n, b / n);
  const h = ((Math.atan2(hy, hx) * 180) / Math.PI + 360) % 360;
  const chroma = sw / n;
  return { h, s: chroma, l, sat: sat / n };
}

// Pop backgrounds, one solid color each.
export const PALETTE = [
  { hex: '#F6D94A', h: 50 },   // yellow
  { hex: '#80F2F5', h: 182 },  // aqua
  { hex: '#A6C979', h: 88 },   // leaf
  { hex: '#A0302A', h: 3 },    // brick red
  { hex: '#5B47EE', h: 247 },  // violet
  { hex: '#86CEAD', h: 152 },  // mint
  { hex: '#EF9A39', h: 32 },   // orange
  { hex: '#F4A9C9', h: 335 },  // pink
  { hex: '#8EC4FF', h: 212 },  // sky
  { hex: '#E8E8E8', h: -1 },   // light gray
];

const NEUTRAL = ['#80F2F5', '#86CEAD', '#F6D94A', '#8EC4FF', '#E8E8E8', '#F4A9C9'];

/** A background that suits the object: a neighboring hue, or a bright pick for gray things. */
export function pickBackground(col, salt = 0) {
  if (!col || col.s < 0.12) return NEUTRAL[Math.abs(Math.round(salt)) % NEUTRAL.length];
  const target = (col.h - 35 + 360) % 360;
  let best = PALETTE[0], bd = 1e9;
  for (const p of PALETTE) {
    if (p.h < 0) continue;
    let d = Math.abs(p.h - target);
    d = Math.min(d, 360 - d);
    if (d < bd) { bd = d; best = p; }
  }
  return best.hex;
}

export function nextBackground(hex) {
  const i = PALETTE.findIndex((p) => p.hex.toLowerCase() === String(hex).toLowerCase());
  return PALETTE[(i + 1) % PALETTE.length].hex;
}

/** Readable text color on top of a background. */
export function inkFor(hex) {
  const v = parseInt(hex.slice(1), 16);
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? '#1a1a1a' : '#ffffff';
}
