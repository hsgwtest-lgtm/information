// gif.js — a looping GIF of a saved model: it turns, floats, bounces… on a
// transparent background (only the object), green screen or its own color.
import { Scene, PerspectiveCamera, WebGLRenderer, Group, Color, Vector3 } from '../vendor/vendor.js';
import { addLights, buildModelMesh, disposeMesh, toThree } from './viewer.js';
import { MOTIONS, motionById } from './motion.js';

const FRAMES = 48;
const DELAY = 50; // ms per frame → 2.4 s loop
const GREEN = '#00ff00';
const DOT = 3; // "dot" style: rendered 3× smaller, then blown up without smoothing

export class GifMaker {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: false });
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new Scene();
    addLights(this.scene);
    this.camera = new PerspectiveCamera(26, 1, 0.01, 100);
    this.outer = new Group(); // lift + squash (world axes, anchored at the feet)
    this.inner = new Group(); // turning
    this.inner.rotation.order = 'YXZ';
    this.outer.add(this.inner);
    this.scene.add(this.outer);
    this.mesh = null;
    this.textures = [];
    this.motion = MOTIONS[0];
    this.background = 'clear';
    this.color = '#ffffff';
    this.dots = false;
    this.size = 360;
    this.running = false;
    this.t0 = 0;
    this.yaw = 0;      // extra turn chosen by dragging the preview
    this.elev = 14;    // degrees the camera looks down
    this.baseYaw = 0;
    this.onAngle = null;
    this.bindDrag();
    const stage = canvas.closest('.gif-stage');
    if (stage) new ResizeObserver(() => { if (this.running) this.resize(); }).observe(stage);
  }

  setSize(size) { this.size = size; this.resize(); }

  setItem(model, images, { front = null, color = '#ffffff' } = {}) {
    if (this.mesh) { this.inner.remove(this.mesh); disposeMesh(this.mesh, this.textures); }
    const built = buildModelMesh(model, images);
    this.mesh = built.mesh;
    this.textures = built.textures;
    const geo = this.mesh.geometry;
    geo.computeBoundingBox();
    const P = geo.attributes.position.array;
    let r = 0;
    for (let i = 0; i < P.length; i += 3) r = Math.max(r, Math.hypot(P[i], P[i + 1], P[i + 2]));
    this.radius = r || 1;
    this.bottom = geo.boundingBox.min.y;
    // show the side the first photo was taken from, turned a little (three-quarter view)
    const f = front ? toThree(front).setY(0) : null;
    const yawF = f && f.lengthSq() > 1e-6 ? Math.atan2(f.x, f.z) : 0;
    this.baseYaw = (28 * Math.PI) / 180 - yawF;
    this.mesh.rotation.y = this.baseYaw + this.yaw;
    this.inner.add(this.mesh);
    this.inner.position.y = -this.bottom;
    this.color = color;
    this.fit();
  }

  setMotion(id) { this.motion = motionById(id); this.fit(); }

  /** Angle to look from: yaw (radians, turns the object) and elevation (degrees). */
  setAngle(yaw, elev) {
    this.yaw = yaw;
    this.elev = Math.max(-15, Math.min(75, elev));
    if (this.mesh) this.mesh.rotation.y = this.baseYaw + this.yaw;
    this.fit();
    this.onAngle?.(this.yaw, this.elev);
  }

  /** Drag the preview: sideways turns the object, up/down looks from higher or lower. */
  bindDrag() {
    let last = null;
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; c.setPointerCapture?.(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      last = [e.clientX, e.clientY];
      this.setAngle(this.yaw + dx * 0.012, this.elev + dy * 0.35);
    });
    const end = () => { last = null; };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }
  setBackground(kind) { this.background = kind; }
  setDots(on) { this.dots = !!on; this.resize(); }

  /**
   * Camera that keeps the whole motion in view, as tight as possible: the
   * object's points are run through the motion and measured on the screen plane.
   */
  fit() {
    if (!this.mesh) return;
    const el = (this.elev * Math.PI) / 180;
    const right = new Vector3(1, 0, 0), up = new Vector3(0, Math.cos(el), -Math.sin(el));
    const back = new Vector3(0, Math.sin(el), Math.cos(el));
    const P = this.mesh.geometry.attributes.position.array;
    const step = Math.max(1, Math.floor(P.length / 3 / 500)) * 3;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const v = new Vector3();
    for (let i = 0; i < FRAMES; i += 2) {
      this.pose(i / FRAMES);
      this.outer.updateMatrixWorld(true);
      const M = this.mesh.matrixWorld;
      for (let k = 0; k < P.length; k += step) {
        v.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(M);
        const x = v.dot(right), y = v.dot(up);
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    this.pose(0);
    const fov = (this.camera.fov * Math.PI) / 180;
    const half = Math.max((x1 - x0) / 2, (y1 - y0) / 2);
    const d = (half / Math.tan(fov / 2)) * 1.1 + this.radius * 0.7;
    const target = right.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
    this.camera.position.copy(target).addScaledVector(back, d);
    this.camera.up.copy(up);
    this.camera.lookAt(target);
    this.camera.near = d * 0.05;
    this.camera.far = d * 4;
    this.camera.updateProjectionMatrix();
  }

  pose(t) {
    const p = this.motion.pose(t), R = this.radius;
    this.outer.position.y = this.bottom + p.y * R;
    this.outer.scale.set(p.sx, p.sy, p.sz);
    this.inner.rotation.set(p.rx, p.ry, p.rz);
  }

  applyBackground() {
    this.scene.background = this.background === 'clear' ? null : new Color(this.background === 'green' ? GREEN : this.color);
  }

  resize() {
    // as big as the stage allows (its padding left free)
    const host = this.canvas.closest('.gif-stage') || this.canvas.parentElement || this.canvas;
    const cs = getComputedStyle(host);
    const w = host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = host.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const css = Math.max(1, Math.floor(Math.min(w, h)));
    if (this.dots) {
      // same number of dots as the GIF will have
      const R = Math.max(8, Math.round(this.size / DOT));
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(R, R, false);
    } else {
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.renderer.setSize(css, css, false);
    }
    this.canvas.style.width = `${css}px`;
    this.canvas.style.height = `${css}px`;
    this.canvas.classList.toggle('dots', this.dots);
  }

  render(t) {
    this.pose(t);
    this.applyBackground();
    this.renderer.render(this.scene, this.camera);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    this.resize();
    const loop = FRAMES * DELAY;
    const tick = (now) => {
      if (!this.running) return;
      this.render(((now - this.t0) % loop) / loop);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  stop() { this.running = false; }

  /** Render every frame at size×size and encode the GIF. Returns a Blob. */
  async encode(size, onProgress) {
    const { GIFEncoder, quantize, applyPalette } = await import('../vendor/extra.js');
    const wasRunning = this.running;
    this.stop();
    const k = this.dots ? DOT : 1, R = Math.round(size / k), S = R * k;
    const clear = this.background === 'clear';
    const gl = this.renderer.getContext();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(R, R, false);
    const buf = new Uint8Array(R * R * 4);
    const frames = [];
    try {
      for (let i = 0; i < FRAMES; i++) {
        this.render(i / FRAMES);
        gl.readPixels(0, 0, R, R, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const out = new Uint8ClampedArray(S * S * 4);
        for (let y = 0; y < S; y++) {
          const row = (R - 1 - Math.floor(y / k)) * R; // WebGL rows run bottom-up
          for (let x = 0; x < S; x++) {
            const si = 4 * (row + Math.floor(x / k)), di = 4 * (y * S + x);
            if (clear && buf[si + 3] < 128) continue; // fully transparent pixel
            out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2]; out[di + 3] = 255;
          }
        }
        frames.push(out);
        if (i % 4 === 3) { onProgress?.(i + 1, FRAMES * 1.25); await new Promise((r) => setTimeout(r, 0)); }
      }
      // one palette for every frame, so colors do not flicker
      const step = 4;
      const sample = new Uint8ClampedArray(Math.ceil(FRAMES / 3) * Math.ceil((S * S) / step) * 4);
      let n = 0;
      for (let f = 0; f < FRAMES; f += 3) {
        const fr = frames[f];
        for (let i = 0; i < S * S; i += step) { sample.set(fr.subarray(4 * i, 4 * i + 4), 4 * n); n++; }
      }
      const format = clear ? 'rgba4444' : 'rgb565';
      const palette = quantize(sample.subarray(0, 4 * n), 256, clear ? { format, oneBitAlpha: true } : { format });
      const ti = clear ? palette.findIndex((c) => c[3] === 0) : -1;
      const enc = GIFEncoder();
      for (let i = 0; i < FRAMES; i++) {
        const index = applyPalette(frames[i], palette, format);
        enc.writeFrame(index, S, S, {
          palette: i === 0 ? palette : undefined,
          delay: DELAY, repeat: 0,
          transparent: ti >= 0, transparentIndex: Math.max(0, ti),
          dispose: ti >= 0 ? 2 : -1,
        });
        if (i % 6 === 5) { onProgress?.(FRAMES + (i + 1) / 4, FRAMES * 1.25); await new Promise((r) => setTimeout(r, 0)); }
      }
      enc.finish();
      return new Blob([enc.bytes()], { type: 'image/gif' });
    } finally {
      this.resize();
      if (wasRunning) this.start();
    }
  }

  dispose() {
    this.stop();
    if (this.mesh) { this.inner.remove(this.mesh); disposeMesh(this.mesh, this.textures); this.mesh = null; }
  }
}
