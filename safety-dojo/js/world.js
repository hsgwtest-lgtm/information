/* 道場の3D：シーン、光、カメラ、タッチ、1つだけを明るく見せる幕 */
(function (G) {
'use strict';
const { T, lin, Atlas } = G.KIT, D2R = Math.PI / 180, clamp = G.SIM.clamp;
const calm = () => G.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOME = { t: [0, 0.3, -0.8], az: 0, el: 51, w: 6.3, h: 13.6 }, WIDE = { t: [0.3, 0.2, -1.1], az: -58, el: 33, w: 15.6, h: 8.6 };
const THEME = { day: { bg: '#ffc91f', sh: 0.3, sky: '#ffffff', gnd: '#ffe08a', hemi: 0.62, sun: '#fff6e0', si: 0.62 }, night: { bg: '#24221b', sh: 0.5, sky: '#8fa0c8', gnd: '#4a3f20', hemi: 0.34, sun: '#ffe2a8', si: 0.46 } };

class World {
  constructor(canvas) {
    this.cv = canvas; const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; this.dpr = Math.min(G.devicePixelRatio || 1, 2); r.setPixelRatio(this.dpr);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 0.4, 90); this.need = true; this.view = 'home'; this.st = {}; this.inset = { t: 0, r: 0, b: 0, l: 0 };
    this.cur = { t: new T.Vector3(...HOME.t), az: HOME.az - 14, el: HOME.el + 10, d: 46, ox: 0, oy: 0 }; this.goal = null; this.user = { az: 0, el: 0, z: 1 }; this.free = null;
    const sc = this.scene; this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 0.6); const sun = this.sun = new T.DirectionalLight(0xffffff, 0.8); sun.position.set(-6, 13, 7); sun.target.position.set(0, 0, -1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 8.6, bottom: -8, near: 2, far: 32 }); sc.add(this.hemi, sun, sun.target); this.hemi.layers.enable(1); sun.layers.enable(1);
    this.gm = new T.ShadowMaterial({ color: lin('#5a3500'), opacity: 0.3 }); const gr = this.ground = new T.Mesh(new T.PlaneGeometry(80, 80), this.gm); gr.rotation.x = -Math.PI / 2; gr.position.y = -0.05; gr.receiveShadow = true; sc.add(gr);
    this.veil = { s: new T.Scene(), c: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false }) }; const vq = new T.Mesh(new T.PlaneGeometry(2, 2), this.veil.m); vq.position.z = -0.5; this.veil.s.add(vq); this.fo = null;
    this.atlas = new Atlas(2048); this.ray = new T.Raycaster(); this.picks = []; this.acts = [];
  }
  add(s, x, z, ry) { s.g.position.set(x, 0, z); s.g.rotation.y = (ry || 0) * D2R; s.ry = ry || 0; this.scene.add(s.g); this.st[s.id] = s; const b = s.box || [s.size[0], s.h || 1.9, s.size[1]], m = new T.Mesh(new T.BoxGeometry(b[0], b[1], b[2]), new T.MeshBasicMaterial({ visible: false })); m.position.set(b[3] || 0, b[1] / 2 + (b[4] || 0), b[5] || 0); m.userData.station = s.id; s.g.add(m); this.picks.push(m); (s.acts || []).forEach(a => { a.userData.station = s.id; this.acts.push(a); }); return s; }
  setTheme(t) {
    this.theme = t; const q = THEME[t]; this.bg = new T.Color(q.bg); this.r.setClearColor(this.bg, 1); this.scene.background = null; this.gm.opacity = q.sh; this.gm.color.copy(lin(t === 'night' ? '#000000' : '#5a3500')); this.hemi.color.copy(lin(q.sky)); this.hemi.groundColor.copy(lin(q.gnd)); this.hemi.intensity = q.hemi; this.sun.color.copy(lin(q.sun)); this.sun.intensity = q.si; this.need = true;
  }
  resize(w, h, inset) { this.W = w; this.H = h; if (inset) this.inset = inset; this.size({ r: 0, b: 0 }); this.need = true; }
  spec(view) {
    let f, ry = 0, g = null; const { W, H, inset: i } = this, vw = Math.max(80, W - i.l - i.r), vh = Math.max(80, H - i.t - i.b), tn = Math.tan(this.cam.fov * D2R / 2);
    if (this.free) { f = this.free.f; ry = this.free.ry; g = this.free.g; } else if (!view || view === 'home') f = vw / vh > 0.95 ? WIDE : HOME; else { const [id, sub] = view.split('/'), s = this.st[id]; g = s.g; ry = s.ry; f = sub && s.sub && s.sub[sub] ? s.sub[sub] : s.focus; }
    const t = new T.Vector3(...f.t); if (g) { g.updateMatrixWorld(); t.applyMatrix4(g.matrixWorld); }
    return { t, az: f.az + ry, el: f.el, d: Math.max(f.w / 2 / (tn * vw / H), f.h / 2 / (tn * vh / H)), ox: W / 2 - (i.l + vw / 2), oy: H / 2 - (i.t + vh / 2) };
  }
  go(view, instant, T0) { this.view = view || 'home'; this.free = null; this.user = { az: 0, el: 0, z: 1 }; this.fly(this.spec(this.view), instant, T0); }
  /* 体感機の中の1点へ寄る（できごとの場所） */
  zoomAt(id, p, w, T0) { const s = this.st[id], f = Object.assign({}, s.focus, { t: p, w, h: w }); this.free = { f, ry: s.ry, g: s.g }; this.user = { az: 0, el: 0, z: 1 }; this.fly(this.spec(), false, T0 || 0.5); }
  fly(b, instant, T0) {
    if (instant || calm()) { this.cur = Object.assign({}, b, { t: b.t.clone() }); this.goal = null; this.need = true; return; }
    const a = this.cur, da = ((b.az - a.az + 540) % 360) - 180; this.goal = { a: Object.assign({}, a, { t: a.t.clone() }), b: Object.assign({}, b, { az: a.az + da }), u: 0, T: T0 || 0.85 }; this.need = true;
  }
  refit(inset, soft) { this.inset = inset; const b = this.spec(this.view), u = this.user; if (this.goal) { Object.assign(this.goal.b, b); return; } const n = { t: b.t, az: b.az + u.az, el: b.el + u.el, d: b.d * u.z, ox: b.ox, oy: b.oy }; if (soft && !calm()) this.goal = { a: Object.assign({}, this.cur, { t: this.cur.t.clone() }), b: n, u: 0, T: 0.35 }; else this.cur = Object.assign(n, { t: n.t.clone() }); this.need = true; }
  orbit(dx, dy) { if (this.goal) return; const u = this.user, b = this.spec(this.view), A = 75; u.az = clamp(u.az - dx * 0.28, -A, A); u.el = clamp(u.el + dy * 0.22, 5 - b.el, 80 - b.el); this.cur.az = b.az + u.az; this.cur.el = b.el + u.el; this.need = true; }
  zoom(f) { if (this.goal) return; const b = this.spec(this.view); this.user.z = clamp(this.user.z * f, 0.3, 1.4); this.cur.d = b.d * this.user.z; this.need = true; }
  pan(dx, dy) { if (this.goal) return; const k = 2 * this.cur.d * Math.tan(this.cam.fov * D2R / 2) / this.H, a = this.cur.az * D2R, e = this.cur.el * D2R, b = this.spec(this.view), t = this.cur.t; t.x -= dx * k * Math.cos(a); t.z += dx * k * Math.sin(a); const v = dy * k; t.y += v * Math.cos(e) * 0.5; t.x -= v * Math.sin(a) * Math.sin(e); t.z -= v * Math.cos(a) * Math.sin(e); const R = this.view === 'home' ? 6 : 1.4; t.x = clamp(t.x, b.t.x - R, b.t.x + R); t.z = clamp(t.z, b.t.z - R, b.t.z + R); t.y = clamp(t.y, 0, 2.4); this.need = true; }
  /* 見せたい部品（Object3D の並び）だけを明るく残す。null で元へ戻す */
  focus(list) {
    if (list && list.length) { const on = new Set(); list.forEach(o => o.traverse(q => on.add(q))); this.scene.traverse(o => { if (o.isMesh) o.layers[on.has(o) ? 'enable' : 'disable'](1); }); this.fo = { u: this.fo ? this.fo.u : 0, on: 1 }; } else if (this.fo) this.fo.on = 0; this.need = true;
  }
  clear(view) { const id = view === 'home' || !view ? null : view.split('/')[0], on = id && this.st[id].on; for (const k in this.st) this.st[k].g.visible = !id || k === id || k === on; this.shown = id || 'home'; this.need = true; }
  step(dt) {
    const g = this.goal, f = this.fo, id = this.view === 'home' ? 'home' : this.view.split('/')[0]; if (this.shown !== id && (!g || g.u > 0.4 || id === 'home')) this.clear(this.view); if (f) { const w = f.on ? 1 : 0; if (f.u !== w) { f.u = clamp(f.u + (f.on ? dt / 0.35 : -dt / 0.25), 0, 1); if (calm()) f.u = w; this.need = true; } if (!f.on && !f.u) this.fo = null; }
    if (g) { g.u = Math.min(1, g.u + dt / g.T); const e = g.u < 0.5 ? 4 * g.u ** 3 : 1 - Math.pow(-2 * g.u + 2, 3) / 2, c = this.cur, L = (p, q) => p + (q - p) * e; c.t.lerpVectors(g.a.t, g.b.t, e); for (const k of ['az', 'el', 'ox', 'oy']) c[k] = L(g.a[k], g.b[k]); c.d = Math.exp(L(Math.log(g.a.d), Math.log(g.b.d))); if (g.u >= 1) this.goal = null; this.need = true; }
    const c = this.cur, a = c.az * D2R, e = c.el * D2R; this.cam.position.set(c.t.x + c.d * Math.sin(a) * Math.cos(e), c.t.y + c.d * Math.sin(e), c.t.z + c.d * Math.cos(a) * Math.cos(e)); this.cam.near = Math.max(0.3, c.d * 0.06); this.cam.far = c.d + 40; this.cam.lookAt(c.t); this.cam.setViewOffset(this.W, this.H, c.ox, c.oy, this.vw, this.vh); this.cam.updateMatrixWorld();
  }
  toScreen(s, p) { const v = new T.Vector3(p[0], p[1], p[2]); if (s) { s.g.updateMatrixWorld(); s.g.localToWorld(v); } v.project(this.cam); return [(v.x + 1) / 2 * this.vw, (1 - v.y) / 2 * this.vh, v.z]; }
  pick(x, y) {
    this.ray.setFromCamera(new T.Vector2(x / this.vw * 2 - 1, 1 - y / this.vh * 2), this.cam); const id = this.view !== 'home' && this.view.split('/')[0], a = id && this.ray.intersectObjects(this.acts.filter(m => m.userData.station === id && m.parent && m.parent.visible), false)[0]; if (a) return { station: id, act: a.object.userData.act };
    const p = this.ray.intersectObjects(this.picks, false)[0]; return p ? { station: p.object.userData.station } : null;
  }
  /* パネルに隠れる部分は、はじめから描かない */
  cut(r, b, soft) { const to = { r: Math.max(0, Math.round(r - 18)), b: Math.max(0, Math.round(b - 18)) }, now = this.cutv || { r: 0, b: 0 }; clearTimeout(this.cutT); if (soft && !calm()) { this.size({ r: Math.min(now.r, to.r), b: Math.min(now.b, to.b) }); this.cutT = setTimeout(() => this.size(to), 380); } else this.size(to); }
  size(v) { const w = this.W - v.r, h = this.H - v.b; this.cutv = v; if (w === this.vw && h === this.vh && this.pr === this.dpr) return; this.vw = w; this.vh = h; this.pr = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; this.cam.aspect = this.W / this.H; this.cam.updateProjectionMatrix(); this.step(0); this.render(); }
  render() {
    const r = this.r; r.autoClear = true; r.render(this.scene, this.cam); const f = this.fo;
    if (f && f.u > 0) { this.veil.m.opacity = 0.66 * f.u; r.autoClear = false; r.shadowMap.autoUpdate = false; r.render(this.veil.s, this.veil.c); r.clearDepth(); this.cam.layers.set(1); r.render(this.scene, this.cam); this.cam.layers.set(0); r.shadowMap.autoUpdate = true; r.autoClear = true; } this.need = false;
  }
}
G.World = World; G.calm = calm;
})(window);
