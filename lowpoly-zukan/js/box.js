// box.js — every collected object in one box, rolling around (BOX view).
// Physics: cannon-es with a convex hull per object (vendor/extra.js, loaded on demand).
// Tilt the iPhone and they roll that way; without the motion sensor the box
// sways slowly by itself. Tap one and it hops up to the screen.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, PlaneGeometry, BoxGeometry, CircleGeometry,
  MeshBasicMaterial, MeshLambertMaterial, CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace,
  Color, Vector2, Vector3, Raycaster,
} from '../vendor/vendor.js';
import { addLights, buildModelMesh, disposeMesh } from './viewer.js';

const SIZE = 1.5;        // every object is scaled to about this across
const G = 24;            // gravity, units/s²
const WALL_H = 0.9;      // visible wall height
const TILT_DEG = 32;     // camera tilt from straight down
const MAX_ITEMS = 40;

let X = null; // cannon-es + quickhull, loaded on first use

/** Farthest-point subset of points (keeps the outline of the shape). */
function farthest(points, n) {
  if (points.length <= n) return points.slice();
  const out = [];
  const d = new Float64Array(points.length).fill(Infinity);
  let cur = 0;
  for (let i = 1; i < points.length; i++) if (points[i].lengthSq() > points[cur].lengthSq()) cur = i;
  for (let k = 0; k < n; k++) {
    out.push(points[cur]);
    let best = -1, bi = 0;
    for (let i = 0; i < points.length; i++) {
      const q = points[i].distanceToSquared(points[cur]);
      if (q < d[i]) d[i] = q;
      if (d[i] > best) { best = d[i]; bi = i; }
    }
    cur = bi;
  }
  return out;
}

function checker(c1, c2, n = 8) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n * 2;
  const g = cv.getContext('2d');
  g.fillStyle = c1; g.fillRect(0, 0, n * 2, n * 2);
  g.fillStyle = c2; g.fillRect(0, 0, n, n); g.fillRect(n, n, n, n);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

const easeOutBack = (x) => { const c = 1.6; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

export class BoxView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene = new Scene();
    this.scene.background = new Color('#3b5dc9');
    addLights(this.scene);
    this.camera = new PerspectiveCamera(38, 1, 0.1, 200);
    this.objects = [];
    this.statics = [];
    this.running = false;
    this.focus = null;       // {obj, t0, from, to, ...} while an object is up front
    this.onSelect = null;    // (index) → show its card
    this.onRelease = null;
    this.grav = new Vector3(0, -1, 0);     // unit direction the objects fall
    this.sensorGrav = null;
    this.tiltOn = false;
    this.ray = new Raycaster();
    this.dim = new Mesh(new PlaneGeometry(400, 400), new MeshBasicMaterial({ color: 0x1a1c2c, transparent: true, opacity: 0, depthWrite: false }));
    this.dim.visible = false;
    this.dim.renderOrder = 5;
    this.scene.add(this.dim);
    this.onOrientation = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const b = (e.beta * Math.PI) / 180, gm = (e.gamma * Math.PI) / 180;
      // gravity in the box: x = screen right, z = screen bottom, y = out of the screen
      const v = new Vector3(Math.sin(gm) * Math.cos(b), -Math.cos(gm) * Math.cos(b), Math.sin(b));
      const a = screen.orientation?.angle ?? (typeof window.orientation === 'number' ? window.orientation : 0);
      if (a) {
        const r = (-a * Math.PI) / 180, x = v.x, z = v.z;
        v.x = x * Math.cos(r) - z * Math.sin(r);
        v.z = x * Math.sin(r) + z * Math.cos(r);
      }
      this.sensorGrav = v.normalize();
    };
    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement || canvas);
  }

  /** Physics and hulls come from a separate bundle (only needed here and for GIFs). */
  static async load() {
    if (!X) X = await import('../vendor/extra.js');
    return X;
  }

  resize() {
    const host = this.canvas.parentElement || this.canvas;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.W) this.fitCamera();
    if (!this.running) this.render();
  }

  // ---------------------------------------------------------------- build

  /** list: [{ model, images, label }] (newest first). Rebuilds the whole box. */
  async setItems(list, onProgress) {
    await BoxView.load();
    this.clear();
    list = list.slice(0, MAX_ITEMS);
    // a tray shaped like the screen (seen at a slant, so a little deeper than tall)
    const aspect = Math.max(0.4, Math.min(1.6, this.camera.aspect || 0.6));
    const area = Math.max(20, list.length * 3.4);
    this.W = Math.sqrt(area * aspect * 0.92);
    this.D = area / this.W;
    this.buildWorld();
    for (let i = 0; i < list.length; i++) {
      this.addObject(list[i], i, list.length);
      if (i % 3 === 2) { onProgress?.(i + 1, list.length); await new Promise((r) => setTimeout(r, 0)); }
    }
    this.fitCamera();
    this.render();
  }

  buildWorld() {
    const { World, Body, Vec3, Box, Plane, Material, ContactMaterial } = X;
    this.world = new World({ gravity: new Vec3(0, -G, 0), allowSleep: true });
    this.world.solver.iterations = 6;
    const mat = new Material('stuff');
    this.world.addContactMaterial(new ContactMaterial(mat, mat, { friction: 0.32, restitution: 0.28 }));
    this.mat = mat;
    const { W, D } = this;
    const addStatic = (shape, x, y, z, rotX = 0) => {
      const b = new Body({ mass: 0, shape, material: mat, position: new Vec3(x, y, z) });
      if (rotX) b.quaternion.setFromEuler(rotX, 0, 0);
      this.world.addBody(b);
      return b;
    };
    addStatic(new Plane(), 0, 0, 0, -Math.PI / 2);                       // floor
    addStatic(new Plane(), 0, 6, 0, Math.PI / 2);                        // lid (invisible)
    const T = 2, H = 8;
    addStatic(new Box(new Vec3(T, H, D / 2 + T)), -W / 2 - T, H, 0);     // walls
    addStatic(new Box(new Vec3(T, H, D / 2 + T)), W / 2 + T, H, 0);
    addStatic(new Box(new Vec3(W / 2 + T, H, T)), 0, H, -D / 2 - T);
    addStatic(new Box(new Vec3(W / 2 + T, H, T)), 0, H, D / 2 + T);

    // what you see: a pixel-checker floor and a low tray rim
    const floorTex = checker('#41a6f6', '#3b8fe0', 8);
    floorTex.repeat.set(W / 1.0, D / 1.0);
    const floor = new Mesh(new PlaneGeometry(W, D), new MeshLambertMaterial({ map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.statics.push(floor);
    const wallMat = new MeshLambertMaterial({ color: 0x333c57 });
    const rimMat = new MeshLambertMaterial({ color: 0xffcd75 });
    const t = 0.28;
    const wall = (w, d, x, z) => {
      const m = new Mesh(new BoxGeometry(w, WALL_H, d), wallMat);
      m.position.set(x, WALL_H / 2, z);
      const rim = new Mesh(new BoxGeometry(w + 0.02, 0.08, d + 0.02), rimMat);
      rim.position.set(x, WALL_H + 0.04, z);
      this.scene.add(m, rim);
      this.statics.push(m, rim);
    };
    wall(t, D + 2 * t, -W / 2 - t / 2, 0);
    wall(t, D + 2 * t, W / 2 + t / 2, 0);
    wall(W, t, 0, -D / 2 - t / 2);
    wall(W, t, 0, D / 2 + t / 2);
    this.shadowGeo = new CircleGeometry(0.5, 20);
  }

  addObject(entry, i, n) {
    const { Body, Vec3, Box, ConvexPolyhedron, quickhull } = X;
    const built = buildModelMesh(entry.model, entry.images, { pixel: !!entry.pixel });
    const vary = 0.9 + 0.2 * ((hash(entry.id || String(i)) % 1000) / 1000);
    const s = (SIZE * vary) / (2 * built.radius);
    built.mesh.scale.setScalar(s);
    // convex hull of a few far-apart vertices: cheap to collide, keeps the silhouette
    const P = built.mesh.geometry.attributes.position.array;
    const pts = [];
    for (let k = 0; k < P.length; k += 9) pts.push(new Vector3(P[k] * s, P[k + 1] * s, P[k + 2] * s));
    const hullPts = farthest(pts, 12);
    const c = new Vector3();
    for (const p of hullPts) c.add(p);
    c.multiplyScalar(1 / hullPts.length);
    const arr = hullPts.map((p) => [p.x - c.x, p.y - c.y, p.z - c.z]);
    let shape;
    try {
      let faces = quickhull(arr, { skipTriangulation: true });
      const used = [...new Set(faces.flat())];
      if (used.length < 4) throw new Error('flat');
      const remap = new Map(used.map((v, k) => [v, k]));
      faces = faces.map((f) => f.map((v) => remap.get(v)));
      shape = new ConvexPolyhedron({ vertices: used.map((v) => new Vec3(...arr[v])), faces });
    } catch {
      // a very flat object: a thin box will do
      const ext = [0, 1, 2].map((a) => Math.max(0.05, ...arr.map((p) => Math.abs(p[a]))));
      shape = new Box(new Vec3(...ext));
    }
    // drop them in one after another, spread over the box
    const cols = Math.max(1, Math.round(Math.sqrt(n * this.W / this.D)));
    const col = i % cols, row = Math.floor(i / cols);
    const x = ((col + 0.5) / cols - 0.5) * this.W * 0.8 + (Math.random() - 0.5) * 0.3;
    const z = (((row + 0.5) / Math.ceil(n / cols)) - 0.5) * this.D * 0.8;
    const body = new Body({
      mass: 1, shape, material: this.mat,
      position: new Vec3(x, 1.4 + i * 0.35, z),
      linearDamping: 0.08, angularDamping: 0.1,
      allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.8,
    });
    body.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    this.world.addBody(body);
    const group = new Group();
    built.mesh.position.set(-c.x, -c.y, -c.z);
    group.add(built.mesh);
    this.scene.add(group);
    const shadow = new Mesh(this.shadowGeo, new MeshBasicMaterial({ color: 0x1a1c2c, transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
    this.scene.add(shadow);
    built.mesh.userData.index = i;
    this.objects.push({ index: i, group, mesh: built.mesh, textures: built.textures, body, shadow, size: SIZE * vary });
  }

  clear() {
    this.release(true);
    for (const o of this.objects) {
      this.scene.remove(o.group, o.shadow);
      disposeMesh(o.mesh, o.textures);
      o.shadow.material.dispose();
    }
    for (const m of this.statics) {
      this.scene.remove(m);
      m.geometry.dispose();
      for (const mt of [].concat(m.material)) { mt.map?.dispose(); mt.dispose(); }
    }
    this.shadowGeo?.dispose();
    this.objects = [];
    this.statics = [];
    this.world = null;
  }

  fitCamera() {
    const tilt = (TILT_DEG * Math.PI) / 180;
    const dir = new Vector3(0, Math.cos(tilt), Math.sin(tilt));
    const target = new Vector3(0, 0, 0);
    const corners = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, WALL_H]) {
      corners.push(new Vector3(sx * (this.W / 2 + 0.3), y, sz * (this.D / 2 + 0.3)));
    }
    let lo = 1, hi = 200;
    for (let it = 0; it < 30; it++) {
      const d = (lo + hi) / 2;
      this.camera.position.copy(target).addScaledVector(dir, d);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld();
      const fits = corners.every((p) => { const q = p.clone().project(this.camera); return Math.abs(q.x) < 0.97 && Math.abs(q.y) < 0.95; });
      if (fits) hi = d; else lo = d;
    }
    this.camera.position.copy(target).addScaledVector(dir, hi);
    this.camera.lookAt(target);
    this.camera.near = 0.1;
    this.camera.far = hi * 4;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- motion

  /** Ask for the motion sensor (must be called from a tap on iOS). */
  async enableTilt() {
    const DOE = window.DeviceOrientationEvent;
    if (!DOE) return false;
    if (typeof DOE.requestPermission === 'function') {
      const r = await DOE.requestPermission().catch(() => 'denied');
      if (r === 'denied') return false;
    }
    window.addEventListener('deviceorientation', this.onOrientation);
    this.tiltOn = true;
    return true;
  }

  disableTilt() {
    window.removeEventListener('deviceorientation', this.onOrientation);
    this.tiltOn = false;
    this.sensorGrav = null;
  }

  /** Give everything a little toss. */
  shake() {
    if (!this.world) return;
    for (const o of this.objects) {
      if (this.focus?.obj === o) continue;
      o.body.wakeUp();
      o.body.velocity.set((Math.random() - 0.5) * 6, 5 + Math.random() * 4, (Math.random() - 0.5) * 6);
      o.body.angularVelocity.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
    }
  }

  updateGravity(time) {
    let g;
    if (this.tiltOn && this.sensorGrav) g = this.sensorGrav;
    else {
      // no sensor: every few seconds the box tips a little another way, things roll
      // over and settle (and go to sleep, which keeps the phone cool)
      if (!this.sway || time > this.sway.until) {
        const a = Math.random() * Math.PI * 2, m = 0.14 + Math.random() * 0.14;
        this.sway = { x: m * Math.cos(a), z: m * Math.sin(a), until: time + 3 + Math.random() * 2 };
      }
      g = new Vector3(this.sway.x, -1, this.sway.z).normalize();
    }
    this.grav.lerp(g, 0.06).normalize();
    this.world.gravity.set(this.grav.x * G, this.grav.y * G, this.grav.z * G);
    if (!this.lastGrav || this.lastGrav.distanceTo(this.grav) > 0.015) {
      this.lastGrav = this.grav.clone();
      for (const o of this.objects) if (this.focus?.obj !== o) o.body.wakeUp();
    }
  }

  // ---------------------------------------------------------------- focus

  bindPointer() {
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), lastX: e.clientX }; });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!down || !this.focus || this.focus.phase !== 'up') return;
      this.focus.spin += (e.clientX - down.lastX) * 0.012;
      down.lastX = e.clientX;
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
      down = null;
      if (moved > 12 || dt > 500) return;
      const hit = this.pick(e.clientX, e.clientY);
      if (this.focus) { if (!hit || hit !== this.focus.obj) this.release(); return; }
      if (hit) this.select(hit);
    });
  }

  pick(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const p = new Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(p, this.camera);
    const hits = this.ray.intersectObjects(this.objects.map((o) => o.mesh), false);
    if (!hits.length) return null;
    return this.objects.find((o) => o.mesh === hits[0].object) || null;
  }

  select(obj) {
    this.world.removeBody(obj.body);
    const fov = (this.camera.fov * Math.PI) / 180;
    const dist = (obj.size / 2) / Math.tan(fov / 2) / 0.44;
    const fwd = new Vector3();
    this.camera.getWorldDirection(fwd);
    const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const to = this.camera.position.clone().addScaledVector(fwd, dist).addScaledVector(up, dist * Math.tan(fov / 2) * 0.3);
    this.focus = {
      obj, phase: 'up', t0: performance.now(), spin: 0,
      from: obj.group.position.clone(), to, q0: obj.group.quaternion.clone(),
    };
    this.dim.position.copy(this.camera.position).addScaledVector(fwd, dist + obj.size * 1.2);
    this.dim.quaternion.copy(this.camera.quaternion);
    this.dim.visible = true;
    this.onSelect?.(obj.index);
  }

  release(silent = false) {
    const f = this.focus;
    if (!f) return;
    this.focus = null;
    this.dim.visible = false;
    this.dim.material.opacity = 0;
    if (this.world) {
      const o = f.obj;
      o.body.position.set((Math.random() - 0.5) * this.W * 0.4, 3.2, (Math.random() - 0.5) * this.D * 0.3);
      o.body.velocity.set(0, -2, 0);
      o.body.angularVelocity.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const q = o.group.quaternion;
      o.body.quaternion.set(q.x, q.y, q.z, q.w);
      this.world.addBody(o.body);
      o.body.wakeUp();
    }
    if (!silent) this.onRelease?.();
  }

  // ---------------------------------------------------------------- loop

  start() {
    if (this.running || !this.world) return;
    this.running = true;
    let last = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.step(dt, now / 1000);
      this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  stop() { this.running = false; }

  step(dt, time) {
    this.updateGravity(time);
    this.world.step(1 / 60, dt, 3);
    for (const o of this.objects) {
      if (this.focus?.obj === o) continue;
      const b = o.body;
      if (b.position.y < -4 || Math.abs(b.position.x) > this.W || Math.abs(b.position.z) > this.D) {
        b.position.set(0, 3, 0); b.velocity.set(0, 0, 0);
      }
      o.group.position.set(b.position.x, b.position.y, b.position.z);
      o.group.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      const h = Math.max(0, b.position.y - o.size * 0.3);
      o.shadow.position.set(b.position.x, 0.01, b.position.z);
      o.shadow.scale.setScalar(o.size * 0.95 * Math.max(0.4, 1 - h * 0.18));
      o.shadow.material.opacity = 0.3 * Math.max(0.2, 1 - h * 0.25);
      o.shadow.visible = true;
    }
    const f = this.focus;
    if (f) {
      const o = f.obj, k = Math.min(1, (performance.now() - f.t0) / 520);
      o.group.position.lerpVectors(f.from, f.to, easeOutBack(k));
      f.spin += dt * 0.9;
      // upright-ish and turning slowly, facing the camera
      o.group.quaternion.copy(f.q0).slerp(this.camera.quaternion, Math.min(1, k * 1.2));
      o.group.rotateY(f.spin);
      o.shadow.visible = false;
      this.dim.material.opacity = 0.62 * Math.min(1, k * 1.6);
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
