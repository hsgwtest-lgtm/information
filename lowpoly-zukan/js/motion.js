// motion.js — looping motions for the GIF maker. t runs 0 → 1 over one loop and
// every motion ends where it started, so the GIF loops without a jump.
// A pose: y (lift, in model radii), rx/ry/rz (radians; ry turns around the
// vertical axis), sx/sy/sz (scale along the world axes, squashing from the bottom).

const TAU = Math.PI * 2;
const still = () => ({ y: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 });

export const MOTIONS = [
  {
    id: 'puka', label: 'プカプカ', note: '回りながら ふわふわ浮かぶ',
    pose(t) {
      const p = still();
      p.ry = TAU * t;
      p.y = 0.14 * Math.sin(TAU * 2 * t);
      p.rz = 0.07 * Math.sin(TAU * 2 * t + 1.2);
      return p;
    },
  },
  {
    id: 'kuru', label: 'くるくる', note: 'その場で 回りつづける',
    pose(t) {
      const p = still();
      p.ry = TAU * 2 * t;
      return p;
    },
  },
  {
    id: 'pyon', label: 'ぴょんぴょん', note: 'はねて 着地で ぺちゃっと',
    pose(t) {
      const p = still();
      const u = (t * 2) % 1;
      const h = 4 * u * (1 - u);
      p.y = 0.5 * h;
      const land = Math.max(0, 1 - u / 0.14) ** 2 + Math.max(0, 1 - (1 - u) / 0.14) ** 2;
      p.sy = 1 - 0.24 * land + 0.08 * h;
      p.sx = p.sz = 1 + 0.12 * land - 0.03 * h;
      p.ry = TAU * t;
      return p;
    },
  },
  {
    id: 'yura', label: 'ゆらゆら', note: '左右に ゆれる（正面のまま）',
    pose(t) {
      const p = still();
      p.rz = 0.3 * Math.sin(TAU * t);
      p.ry = 0.35 * Math.sin(TAU * t + Math.PI / 2);
      p.y = 0.05 * Math.sin(TAU * 2 * t);
      return p;
    },
  },
  {
    id: 'guru', label: 'ぐるぐる', note: 'いろんな向きに 転がる',
    pose(t) {
      const p = still();
      p.rx = TAU * t;
      p.ry = TAU * t;
      return p;
    },
  },
  {
    id: 'doki', label: 'ドキドキ', note: '回りながら どくん どくん',
    pose(t) {
      const p = still();
      const u = (t * 2) % 1;
      const beat = Math.exp(-(((u - 0.04) / 0.05) ** 2)) + 0.7 * Math.exp(-(((u - 0.24) / 0.05) ** 2));
      p.sx = p.sy = p.sz = 1 + 0.14 * beat;
      p.ry = TAU * t;
      return p;
    },
  },
];

export const motionById = (id) => MOTIONS.find((m) => m.id === id) || MOTIONS[0];
