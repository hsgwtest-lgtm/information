/* 開発室の床・壁・窓・小物。部屋そのもの（広さ、床、壁、窓、光の入り方）は ../compj/room.js と同じで、
   工場だけの物を、開発の仕事場の物に替えてある。床の白線は、Gitの枝の形 */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, plate, FONT } = G.KIT, { C, mesh, touch, base } = G.ST;
const WZ = -3.5;                    // 奥の壁
function room(A, o) {
  o = o || {};
  const g = new T.Group(), k = new Kit(A);
  /* 床 */
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#1f6a53'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,20,10,.07)'; const r = Math.random() * 2.2; c.fillRect(Math.random() * 512, Math.random() * 512, r, r); }
  const ft = new T.CanvasTexture(cv); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(18, 18); ft.encoding = T.sRGBEncoding; ft.anisotropy = 4;
  const fm = new T.MeshStandardMaterial({ map: ft, roughness: 0.62, metalness: 0, envMap: MAT.matte.envMap, envMapIntensity: 0.3 });
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 8; floor.receiveShadow = true; g.add(floor);
  /* 区画線 */
  const line = (w, d, x, z, hex, ry) => k.box(w, 0.004, d, x, 0.003, z, hex, { c: 0, bin: 'matte', ry: ry || 0 });
  /* 床の線：手前の太い線が main。途中で feature が枝分かれして、また合流する */
  const W1 = '#f2efe2', paint = t => (x, w, h) => { x.fillStyle = 'rgba(242,239,226,.94)'; x.font = h * 0.9 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h * 0.54); };
  const flat = (pts, r) => { for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az); k.box(l + r * 0.8, 0.004, r, (ax + bx) / 2, 0.003 + i * 0.00002, (az + bz) / 2, W1, { c: 0, bin: 'matte', ry: -Math.atan2(bz - az, bx - ax) }); } }, dot = (x, z, R) => { k.cyl(R, 0.005, x, 0.0038, z, W1, { seg: 28, c: 0, bin: 'matte' }); k.cyl(R * 0.62, 0.0055, x, 0.0041, z, '#2a8064', { seg: 24, c: 0, bin: 'matte' }); };
  const ZM = 3.62, ZF = 1.22, bend = (x0, z0, x1, z1) => Array.from({ length: 11 }, (_, i) => { const u = i / 10, e = u * u * (3 - 2 * u); return [x0 + (x1 - x0) * u, z0 + (z1 - z0) * e]; });
  flat([[-9, ZM], [9, ZM]], 0.09); flat(bend(-3.15, ZM, -2.35, ZF), 0.06); flat([[-2.35, ZF], [2.55, ZF]], 0.06); flat(bend(2.55, ZF, 3.35, ZM), 0.06);
  for (const x of [-5.4, -3.15, -0.95, 1.2, 3.35, 5.6]) dot(x, ZM, 0.13); for (const x of [-1.55, 0.35, 1.85]) dot(x, ZF, 0.10);
  for (const x of [-4.3, 0.12, 4.5]) k.label(1.0, 0.44, x, 0.0085, ZM + 0.36, paint('main'), { rx: -Math.PI / 2, dpm: 260 });
  /* 壁 */
  k.box(24, 4.6, 0.1, 0, 2.3, WZ - 0.05, '#e7e2d1', { c: 0, bin: 'matte' }); k.box(24, 1.12, 0.012, 0, 0.56, WZ + 0.004, '#8fb5a2', { c: 0, bin: 'matte' }); k.box(24, 0.04, 0.02, 0, 1.13, WZ + 0.008, '#5c7d6e', { c: 0, bin: 'matte' }); k.box(24, 0.12, 0.03, 0, 0.06, WZ + 0.012, '#3e5249', { c: 0, bin: 'matte' });
  /* 窓 */
  const win = new T.MeshBasicMaterial({ color: 0xffffff }); const wcv = document.createElement('canvas'); wcv.width = 64; wcv.height = 64; const wt = new T.CanvasTexture(wcv); wt.encoding = T.sRGBEncoding; win.map = wt;
  const wx = [-4.7, -2.35, 0, 2.35, 4.7];
  wx.forEach(x => { const m = new T.Mesh(new T.PlaneGeometry(2.0, 0.92), win); m.position.set(x, 3.36, WZ + 0.012); g.add(m); for (const y of [-1, 1]) k.box(2.1, 0.05, 0.06, x, 3.36 + y * 0.47, WZ + 0.03, C.alu, { bin: 'metal' }); for (const q of [-1, -0.34, 0.34, 1]) k.box(0.045, 0.94, 0.05, x + q * 1.02, 3.36, WZ + 0.03, C.alu, { bin: 'metal' }); });
  /* 壁の小物 */
  k.label(1.2, 0.24, 1.36, 2.70, WZ + 0.02, (x, w, h) => {
    x.fillStyle = '#fbfaf3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1e8a55'; x.lineWidth = h * 0.05; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    x.fillStyle = '#17231e'; x.font = h * 0.62 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('記録', w * 0.25, h * 0.53); x.fillText('第一', w * 0.75, h * 0.53);
    const u = h * 0.11, cx = w / 2, cy = h / 2; x.strokeStyle = x.fillStyle = '#1e8a55'; x.lineWidth = h * 0.07; x.beginPath(); x.moveTo(cx - u * 1.5, cy + u * 2.2); x.lineTo(cx - u * 1.5, cy - u * 2.2); x.moveTo(cx - u * 1.5, cy + u * 1.4); x.bezierCurveTo(cx - u * 1.5, cy, cx + u * 1.6, cy + u * 0.6, cx + u * 1.6, cy - u * 1.2); x.stroke(); for (const [p, q] of [[-1.5, 2.2], [-1.5, -2.2], [1.6, -1.5]]) { x.beginPath(); x.arc(cx + u * p, cy + u * q, u * 0.95, 0, 7); x.fill(); }
  }, { dpm: 420 });
  k.box(1.24, 0.28, 0.02, 1.36, 2.70, WZ + 0.006, '#cfcab8');
  k.label(0.52, 0.72, 3.55, 1.95, WZ + 0.015, (x, w, h) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d5fbf'; x.fillRect(0, 0, w, h * 0.24); x.fillStyle = '#fff'; x.font = h * 0.13 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('心得', w / 2, h * 0.125); x.fillStyle = '#17231e'; x.font = h * 0.088 + 'px ' + FONT; ['小さく', 'こまめに', '目的は1つ', 'メモを残す', '鍵は入れない'].forEach((t, i) => x.fillText(t, w / 2, h * (0.33 + i * 0.135))); }, { dpm: 330 });
  k.label(0.6, 0.42, 3.55, 2.62, WZ + 0.015, (x, w, h) => { x.fillStyle = '#f6c61d'; x.fillRect(0, 0, w, h); x.fillStyle = '#17231e'; x.font = h * 0.26 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('送る前に', w / 2, h * 0.33); x.font = h * 0.2 + 'px ' + FONT; x.fillText('status よし', w / 2, h * 0.7); }, { dpm: 330 });
  /* ケーブルラック（はしご形） */
  for (const z of [0.05, 0.25]) k.box(9.6, 0.045, 0.016, -0.4, 2.335, WZ + z, C.steel, { bin: 'metal', c: 0 }); for (let i = 0; i < 40; i++) k.box(0.022, 0.016, 0.2, -5.15 + i * 0.245, 2.32, WZ + 0.15, C.steel, { bin: 'metal', c: 0 });
  [['#2b3436', 0.10], ['#3a5fa8', 0.14], ['#2b3436', 0.175], ['#8d9793', 0.21]].forEach(([h, z]) => k.cyl(0.013, 9.5, -0.4, 2.345, WZ + z, h, { ax: 'x', seg: 7, c: 0 }));
  for (const x of [-4.6, -3.1, 1.75, 3.6]) k.box(0.03, 0.22, 0.28, x, 2.22, WZ + 0.14, C.steel, { bin: 'metal', c: 0 });
  for (const x of [-2.55, -2.45, -2.35]) k.cyl(0.016, 0.34, x, 2.18, WZ + 0.16, C.graph, { seg: 8, c: 0 });
  /* 消火器 */
  k.push(1.72, 0, WZ + 0.2); k.cyl(0.075, 0.42, 0, 0.25, 0, C.red, { seg: 18, c: 0.03 }); k.cyl(0.03, 0.06, 0, 0.48, 0, C.black, { seg: 12 }); k.box(0.1, 0.02, 0.03, 0.03, 0.52, 0, C.black); k.pipe([[0.03, 0.49, 0], [0.11, 0.42, 0.02], [0.1, 0.22, 0.04]], 0.01, C.black); k.label(0.09, 0.13, 0, 0.27, 0.076, '消\n火\n器', { bg: 'none', fg: '#fff', dpm: 700 }); k.pop();
  /* 観葉植物 */
  k.push(3.55, 0, WZ + 0.3); k.rev([[0, 0], [0.11, 0], [0.145, 0.26], [0.125, 0.26], [0.12, 0.235], [0, 0.235]], 0, 0, 0, '#ece7d6', { seg: 16 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.35 + (i % 3) * 0.2; k.ext([[0, 0], [0.05, 0.16], [0.035, 0.36], [0, 0.5], [-0.035, 0.36], [-0.05, 0.16]], 0.008, Math.cos(a) * 0.03, 0.24, Math.sin(a) * 0.03, i % 2 ? '#2f8a4c' : '#3fa35d', { c: 0, bin: 'matte', rx: Math.sin(a) * t, rz: -Math.cos(a) * t, ry: 0 }); } k.pop();
  /* 左右の景色（横長の画面で見える）：サーバーの棚、休憩室の扉、コーヒーの台、ソファ */
  k.push(-5.35, 0, WZ + 0.42); for (const x of [-0.46, 0.46]) { k.box(0.86, 2.05, 0.7, x, 1.04, 0, '#39464a'); k.box(0.76, 1.9, 0.012, x, 1.05, 0.352, '#20292a', { c: 0 }); for (let i = 0; i < 9; i++) { k.box(0.72, 0.14, 0.02, x, 0.25 + i * 0.2, 0.362, i % 3 === 1 ? '#4b5a5e' : '#2f3b3f'); for (let j = 0; j < 4; j++) k.box(0.02, 0.02, 0.006, x - 0.3 + j * 0.05, 0.28 + i * 0.2, 0.374, (i * 3 + j) % 4 ? '#35f07f' : '#ffb02e', { c: 0, bin: 'glow' }); for (let j = 0; j < 6; j++) k.box(0.03, 0.07, 0.006, x + 0.05 + j * 0.045, 0.25 + i * 0.2, 0.374, '#1a2223', { c: 0 }); } } k.pop();
  k.push(5.35, 0, WZ + 0.03); for (const q of [-1, 1]) { k.box(0.98, 2.2, 0.05, q * 0.5, 1.1, 0.02, '#cfd8d3'); k.box(0.78, 1.5, 0.012, q * 0.5, 1.3, 0.048, '#a9cbd2', { c: 0 }); k.box(0.03, 0.4, 0.05, q * 0.08, 1.1, 0.07, C.steel, { bin: 'metal' }); } k.box(2.16, 0.1, 0.12, 0, 2.25, 0.04, C.graph); for (const x of [-1.05, 1.05]) k.box(0.08, 2.25, 0.1, x, 1.12, 0.03, C.graph); k.label(0.5, 0.16, 0, 2.42, 0.032, '休憩室', { dpm: 360 }); k.pop();
  k.push(4.75, 0, -2.55, 0, -0.25); k.box(1.1, 0.04, 0.5, 0, 0.86, 0, C.wood, { bin: 'matte' }); k.box(1.04, 0.82, 0.44, 0, 0.42, 0, C.beige); for (const x of [-0.26, 0.26]) k.box(0.48, 0.72, 0.012, x, 0.42, 0.225, C.beige2); k.box(0.3, 0.42, 0.34, -0.28, 1.09, 0, C.graph); k.box(0.2, 0.14, 0.02, -0.28, 1.2, 0.172, '#20292a', { c: 0 }); k.box(0.02, 0.02, 0.01, -0.2, 1.1, 0.178, '#35f07f', { c: 0, bin: 'glow' }); k.cyl(0.04, 0.09, -0.28, 0.94, 0.1, C.white, { seg: 16 }); for (let i = 0; i < 4; i++) k.cyl(0.04, 0.09, 0.08 + (i % 2) * 0.1, 0.925 + (i > 1 ? 0.09 : 0), 0.06, [C.orange, C.blue, C.green, C.white][i], { seg: 16 }); k.cyl(0.06, 0.2, 0.38, 0.98, -0.02, '#7c4a2a', { seg: 18 }); k.pop();
  k.push(-4.7, 0, -0.7, 0, 0.6); k.box(1.5, 0.22, 0.66, 0, 0.26, 0, '#2f6fb0', { c: 0.05, bin: 'matte' }); k.box(1.5, 0.5, 0.2, 0, 0.52, -0.28, '#2f6fb0', { c: 0.05, bin: 'matte' }); for (const q of [-1, 1]) { k.box(0.18, 0.42, 0.68, q * 0.74, 0.36, 0, '#28619b', { c: 0.05, bin: 'matte' }); k.box(0.62, 0.12, 0.52, q * 0.32, 0.41, 0.05, '#3b7fc4', { c: 0.04, bin: 'matte' }); } for (const x of [-0.6, 0.6]) for (const z of [-0.24, 0.24]) k.cyl(0.025, 0.14, x, 0.07, z, C.graph, { seg: 8 }); k.pop();
  g.add(k.build());
  /* 時計 */
  const ck = new T.Group(), kk = new Kit(A); kk.cyl(0.2, 0.04, 0, 0, 0.02, C.graph, { ax: 'z', seg: 32 }); kk.cyl(0.182, 0.006, 0, 0, 0.041, '#fbfaf3', { ax: 'z', seg: 32, c: 0, bin: 'matte' }); for (let i = 0; i < 12; i++) kk.box(0.008, i % 3 ? 0.018 : 0.032, 0.003, Math.sin(i * Math.PI / 6) * 0.158, Math.cos(i * Math.PI / 6) * 0.158, 0.046, C.black, { c: 0, rz: -i * Math.PI / 6 }); ck.add(kk.build());
  const hand = (w, l, hx) => { const m = mesh(new T.BoxGeometry(w, l, 0.004).translate(0, l * 0.4, 0), hx); const q = new T.Group(); q.add(m); q.position.z = 0.05; ck.add(q); return q; };
  const hh = hand(0.014, 0.1, C.black), hm = hand(0.009, 0.15, C.black); ck.position.set(-0.38, 2.72, WZ); g.add(ck);
  const tickClock = () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; hm.rotation.z = -m / 60 * Math.PI * 2; hh.rotation.z = -((d.getHours() % 12) + m / 60) / 12 * Math.PI * 2; };
  tickClock();
  /* 照明スイッチ */
  const sw = base('light', '照明'); const sk = new Kit(A); sk.box(0.11, 0.17, 0.014, 0, 0, 0.007, C.white); sk.label(0.1, 0.03, 0, 0.115, 0.004, '照明', { dpm: 900 }); sw.g.add(sk.build()); const rk = mesh(G.KIT.chamferBox(0.05, 0.08, 0.016, 0.004), '#fdfcf6'); rk.position.z = 0.016; sw.g.add(rk); sw.g.position.set(1.72, 1.42, WZ + 0.005); g.add(sw.g); sw.rk = rk; touch(sw, sw.g, 0.3, 0.36, 0.14, 0, 0.02, 0.04); 
  /* 足元の影 */
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sg = sc.getContext('2d'); const id = sg.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const dx = Math.max(0, Math.abs(x - 31.5) - 12) / 19, dy = Math.max(0, Math.abs(y - 31.5) - 12) / 19, d = Math.min(1, Math.hypot(dx, dy)); id.data[(y * 64 + x) * 4 + 3] = 255 * Math.pow(1 - d, 1.7) * 0.5; } sg.putImageData(id, 0, 0);
  const sm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const blob = (x, z, w, d, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w * 1.45, d * 1.45), sm); m.rotation.set(-Math.PI / 2, 0, ry || 0); m.position.set(x, 0.0065, z); m.renderOrder = 1; g.add(m); return m; };
  /* 窓の空 */
  const sky = night => { const q = wcv.getContext('2d'), r = q.createLinearGradient(0, 0, 0, 64); if (night) { r.addColorStop(0, '#10263a'); r.addColorStop(1, '#2a4c5e'); } else { r.addColorStop(0, '#9fd0ea'); r.addColorStop(1, '#eef6ee'); } q.fillStyle = r; q.fillRect(0, 0, 64, 64); if (night) { q.fillStyle = '#dfe9d8'; for (const [x, y] of [[9, 12], [30, 8], [50, 18], [41, 26], [18, 24]]) q.fillRect(x, y, 1, 1); } wt.needsUpdate = true; };
  return { g, tickClock, sw, blob, sky, floor: fm, WZ };
}
G.ROOM = { room, WZ };
})(window);
