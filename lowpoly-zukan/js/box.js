// box.js — every collected object in one see-through cube (BOX view).
// Drag to turn the cube and everything inside tumbles; tilt the iPhone and they
// roll that way. Tap one and it hops up to the screen.
// Physics runs in the cube's own frame (cannon-es, a convex hull per object):
// turning the cube = turning gravity the other way, which stays stable however
// fast you spin it.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, PlaneGeometry, BoxGeometry, CircleGeometry,
  MeshBasicMaterial, MeshLambertMaterial, CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace,
  Color, Vector2, Vector3, Quaternion, Raycaster,
} from '../vendor/vendor.js';
import { addLights, buildModelMesh, disposeMesh } from './viewer.js';

const SIZE = 1.5;        // every object is scaled to about this across
const G = 24;            // gravity, units/s²
const TILT_DEG = 18;     // camera looks down a little
const MAX_ITEMS = 40;
const EDGE = 0.09;       // thickness of the cube's edges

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
    this.grav = new Vector3(0, -1, 0);     // unit direction the objects fall (world)
    this.cube = new Group();               // the see-through cube; its turn is `rot`
    this.scene.add(this.cube);
    this.rot = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.5)
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.25));
    this.spinVel = new Vector2(0, 0);      // drag speed, for a little momentum
    this.lastDrag = 0;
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
    // a cube roomy enough that they can tumble
    this.L = Math.max(3.4, Math.cbrt(list.length * 6.5));
    this.W = this.D = this.L;
    this.buildWorld();
    for (let i = 0; i < list.length; i++) {
      this.addObject(list[i], i, list.length);
      if (i % 3 === 2) { onProgress?.(i + 1, list.length); await new Promise((r) => setTimeout(r, 0)); }
    }
    this.fitCamera();
    this.render();
  }

  buildWorld() {
    const { World, Body, Vec3, Plane, Material, ContactMaterial } = X;
    this.world = new World({ gravity: new Vec3(0, -G, 0), allowSleep: true });
    this.world.solver.iterations = 6;
    const mat = new Material('stuff');
    this.world.addContactMaterial(new ContactMaterial(mat, mat, { friction: 0.32, restitution: 0.3 }));
    this.mat = mat;
    const h = this.L / 2;
    // six walls facing inward (cube frame)
    const walls = [
      [[0, -h, 0], [-Math.PI / 2, 0, 0]], [[0, h, 0], [Math.PI / 2, 0, 0]],
      [[-h, 0, 0], [0, Math.PI / 2, 0]], [[h, 0, 0], [0, -Math.PI / 2, 0]],
      [[0, 0, -h], [0, 0, 0]], [[0, 0, h], [0, Math.PI, 0]],
    ];
    for (const [p, e] of walls) {
      const b = new Body({ mass: 0, shape: new Plane(), material: mat, position: new Vec3(...p) });
      b.quaternion.setFromEuler(...e);
      this.world.addBody(b);
    }

    // what you see: faint glass faces (only the far ones, from inside) and pixel-yellow edges
    const glass = new Mesh(new BoxGeometry(this.L, this.L, this.L),
      new MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.14, side: 1, depthWrite: false }));
    glass.renderOrder = 0;
    this.cube.add(glass);
    this.statics.push(glass);
    const edgeMat = new MeshLambertMaterial({ color: 0xffcd75, emissive: 0x6b4a10 });
    const len = this.L + EDGE;
    for (const a of [0, 1, 2]) for (const u of [-h, h]) for (const v of [-h, h]) {
      const size = [EDGE, EDGE, EDGE];
      size[a] = len;
      const m = new Mesh(new BoxGeometry(...size), edgeMat);
      const pos = [u, v];
      pos.splice(a, 0, 0);
      m.position.set(...pos);
      this.cube.add(m);
      this.statics.push(m);
    }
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
    // start spread out through the cube, then they all fall together
    const g = Math.max(1, Math.ceil(Math.cbrt(n)));
    const cell = (k) => ((k + 0.5) / g - 0.5) * (this.L - SIZE) * 0.9;
    const body = new Body({
      mass: 1, shape, material: this.mat,
      position: new Vec3(cell(i % g), cell(Math.floor(i / (g * g)) % g), cell(Math.floor(i / g) % g)),
      linearDamping: 0.08, angularDamping: 0.1,
      allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.8,
    });
    body.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    this.world.addBody(body);
    const group = new Group();
    built.mesh.position.set(-c.x, -c.y, -c.z);
    group.add(built.mesh);
    this.scene.add(group);
    built.mesh.userData.index = i;
    this.objects.push({ index: i, group, mesh: built.mesh, textures: built.textures, body, size: SIZE * vary });
  }

  clear() {
    this.release(true);
    for (const o of this.objects) {
      this.scene.remove(o.group);
      disposeMesh(o.mesh, o.textures);
    }
    const mats = new Set();
    for (const m of this.statics) {
      m.parent?.remove(m);
      m.geometry.dispose();
      for (const mt of [].concat(m.material)) mats.add(mt);
    }
    for (const mt of mats) { mt.map?.dispose(); mt.dispose(); }
    this.objects = [];
    this.statics = [];
    this.world = null;
  }

  fitCamera() {
    const tilt = (TILT_DEG * Math.PI) / 180;
    const R = (this.L / 2) * Math.sqrt(3) + EDGE;
    const fov = (this.camera.fov * Math.PI) / 180;
    const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect));
    const d = (R / Math.sin(fit / 2)) * 0.93;
    this.camera.position.set(0, d * Math.sin(tilt), d * Math.cos(tilt));
    this.camera.lookAt(0, 0, 0);
    this.camera.near = 0.1;
    this.camera.far = d * 4;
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
      const v = new Vector3((Math.random() - 0.5) * 6, 5 + Math.random() * 4, (Math.random() - 0.5) * 6).applyQuaternion(this.rot.clone().invert());
      o.body.velocity.set(v.x, v.y, v.z);
      o.body.angularVelocity.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
    }
  }

  updateGravity(time, dt) {
    let g;
    if (this.tiltOn && this.sensorGrav) g = new Vector3(this.sensorGrav.x, this.sensorGrav.y, this.sensorGrav.z);
    else g = new Vector3(0, -1, 0);
    this.grav.lerp(g, 0.2).normalize();
    // left alone for a while: the cube turns slowly by itself so things keep tumbling
    const idle = !this.dragging && time - this.lastDrag > 4;
    if (idle && !this.focus) this.spinVel.set(0.12, 0.05);
    else if (!this.dragging) this.spinVel.multiplyScalar(Math.pow(0.04, dt));
    if (!this.dragging && this.spinVel.lengthSq() > 1e-6) this.turn(this.spinVel.x * dt, this.spinVel.y * dt);
    // physics lives in the cube's frame: gravity turned the other way
    const local = this.grav.clone().applyQuaternion(this.rot.clone().invert());
    this.world.gravity.set(local.x * G, local.y * G, local.z * G);
    if (!this.lastGrav || this.lastGrav.distanceTo(local) > 0.01) {
      this.lastGrav = local;
      for (const o of this.objects) if (this.focus?.obj !== o) o.body.wakeUp();
    }
  }

  /** Turn the cube: yaw around the screen's up axis, pitch around its right axis. */
  turn(yaw, pitch) {
    const up = new Vector3(0, 1, 0), right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const q = new Quaternion().setFromAxisAngle(up, yaw).multiply(new Quaternion().setFromAxisAngle(right, pitch));
    this.rot.premultiply(q).normalize();
  }

  /**
   * A quick flick also throws things against the walls: in the cube's frame
   * the walls stand still, so the contents get the opposite turn's push.
   */
  fling(yaw, pitch, dt) {
    const inv = this.rot.clone().invert();
    const up = new Vector3(0, 1, 0), right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const w = up.multiplyScalar(yaw).addScaledVector(right, pitch).applyQuaternion(inv).multiplyScalar(0.35 / dt);
    const r = new Vector3(), dv = new Vector3();
    for (const o of this.objects) {
      if (this.focus?.obj === o) continue;
      const bd = o.body;
      r.set(bd.position.x, bd.position.y, bd.position.z);
      dv.crossVectors(w, r).multiplyScalar(-1);
      bd.wakeUp();
      bd.velocity.x += dv.x; bd.velocity.y += dv.y; bd.velocity.z += dv.z;
      const sp = bd.velocity.length();
      if (sp > 14) bd.velocity.scale(14 / sp, bd.velocity);
    }
  }

  // ---------------------------------------------------------------- focus

  bindPointer() {
    let down = null;
    this.dragging = false;
    this.canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, ly: e.clientY, lt: performance.now() };
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
      const now = performance.now(), dt = Math.max(1, now - down.lt) / 1000;
      down.lx = e.clientX; down.ly = e.clientY; down.lt = now;
      if (this.focus) { if (this.focus.phase === 'up') this.focus.spin += dx * 0.012; return; }
      if (!this.dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return;
      this.dragging = true;
      const k = 0.008, yaw = dx * k, pitch = dy * k;
      this.turn(yaw, pitch);
      this.fling(yaw, pitch, dt);
      this.spinVel.set(yaw / dt, pitch / dt).clampLength(0, 6);
      this.lastDrag = now / 1000;
    });
    const end = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
      const wasDrag = this.dragging;
      down = null;
      this.dragging = false;
      this.lastDrag = performance.now() / 1000;
      if (wasDrag || moved > 12 || dt > 500) return;
      const hit = this.pick(e.clientX, e.clientY);
      if (this.focus) { if (!hit || hit !== this.focus.obj) this.release(); return; }
      if (hit) this.select(hit);
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', (e) => { down = null; this.dragging = false; void e; });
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
      const inv = this.rot.clone().invert();
      const up = new Vector3(0, this.L * 0.25, 0).applyQuaternion(inv);
      o.body.position.set(up.x, up.y, up.z);
      o.body.velocity.set(0, 0, 0);
      o.body.angularVelocity.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const q = inv.multiply(o.group.quaternion);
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
    this.updateGravity(time, dt);
    this.world.step(1 / 60, dt, 3);
    this.cube.quaternion.copy(this.rot);
    const p = new Vector3(), q = new Quaternion(), lim = this.L;
    for (const o of this.objects) {
      if (this.focus?.obj === o) continue;
      const b = o.body;
      if (Math.abs(b.position.x) > lim || Math.abs(b.position.y) > lim || Math.abs(b.position.z) > lim) {
        b.position.set(0, 0, 0); b.velocity.set(0, 0, 0);
      }
      p.set(b.position.x, b.position.y, b.position.z).applyQuaternion(this.rot);
      q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).premultiply(this.rot);
      o.group.position.copy(p);
      o.group.quaternion.copy(q);
    }
    const f = this.focus;
    if (f) {
      const o = f.obj, k = Math.min(1, (performance.now() - f.t0) / 520);
      o.group.position.lerpVectors(f.from, f.to, easeOutBack(k));
      f.spin += dt * 0.9;
      o.group.quaternion.copy(f.q0).slerp(this.camera.quaternion, Math.min(1, k * 1.2));
      o.group.rotateY(f.spin);
      this.dim.material.opacity = 0.62 * Math.min(1, k * 1.6);
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
