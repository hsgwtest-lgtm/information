// viewer.js — 360° viewer on a single pop color.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Group, Mesh,
  HemisphereLight, DirectionalLight, BufferGeometry, Float32BufferAttribute,
  MeshLambertMaterial, CanvasTexture, SRGBColorSpace, LinearFilter, NearestFilter,
  LinearMipmapLinearFilter, Vector3, OrbitControls, GLTFExporter,
} from '../vendor/vendor.js';

/** Model space (x east, y north, z up) → three.js (y up). */
export const toThree = (v) => new Vector3(v[0], v[2], -v[1]);

/** The same soft light everywhere the models are shown. */
export function addLights(scene) {
  scene.add(new HemisphereLight(0xffffff, 0x8c8c8c, 2.5));
  const sun = new DirectionalLight(0xffffff, 1.25);
  sun.position.set(3, 5, 4);
  scene.add(sun);
}

/** Textures with crisp (dot) or smooth sampling. */
export function setTextureFilter(textures, pixel) {
  for (const t of textures) {
    t.magFilter = pixel ? NearestFilter : LinearFilter;
    t.minFilter = pixel ? NearestFilter : LinearMipmapLinearFilter;
    t.generateMipmaps = !pixel;
    t.needsUpdate = true;
  }
}

/**
 * A saved model as a three.js mesh (y up, centered).
 * model: {positions, uvs, groups:[{start,count,tex}]}; images: one canvas per texture.
 */
export function buildModelMesh(model, images, { pixel = false } = {}) {
  const src = model.positions, p = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) { p[i] = src[i]; p[i + 1] = src[i + 2]; p[i + 2] = -src[i + 1]; }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(model.uvs, 2));
  geo.computeVertexNormals();
  const textures = images.map((img) => {
    const t = new CanvasTexture(img);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 2;
    return t;
  });
  const mats = model.groups.map((g, k) => {
    geo.addGroup(g.start, g.count, k);
    return new MeshLambertMaterial({ map: textures[g.tex], flatShading: true });
  });
  setTextureFilter(textures, pixel);
  const mesh = new Mesh(geo, mats);
  geo.computeBoundingSphere();
  return { mesh, textures, radius: geo.boundingSphere.radius || 1 };
}

export function disposeMesh(mesh, textures = []) {
  mesh.geometry.dispose();
  for (const m of [].concat(mesh.material)) m.dispose();
  for (const t of textures) t.dispose();
}

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene = new Scene();
    this.scene.background = new Color('#F6D94A');
    this.camera = new PerspectiveCamera(30, 1, 0.01, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.12, enablePan: false, rotateSpeed: 0.9,
      autoRotate: true, autoRotateSpeed: 2.4,
    });
    this.controls.addEventListener('start', () => { this.autoFit = false; this.setAutoRotate(false); });
    this.autoFit = false;
    addLights(this.scene);
    this.group = new Group();
    this.scene.add(this.group);
    this.mesh = null;
    this.textures = [];
    this.pixel = false;
    this.running = false;
    this.onAutoRotate = null;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement || canvas);
  }

  resize() {
    const host = this.canvas.parentElement || this.canvas;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // until the user touches the model, keep it fitted to the (possibly new) stage size
    if (this.autoFit && this.mesh) {
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      this.camera.position.copy(this.controls.target).addScaledVector(dir, this.fitDistance());
      this.controls.update();
    }
    this.render();
  }

  fitDistance() {
    const fov = (this.camera.fov * Math.PI) / 180;
    const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect));
    return (this.radius / Math.sin(fit / 2)) * 1.1;
  }

  clear() {
    if (!this.mesh) return;
    this.group.remove(this.mesh);
    disposeMesh(this.mesh, this.textures);
    this.mesh = null;
    this.textures = [];
  }

  /**
   * model: {positions, uvs, groups:[{start,count,tex}]} in model space;
   * images: canvases, one per texture index; front: direction (model space)
   * from the object toward the first photo.
   */
  setModel(model, images, { front = null, keepView = false } = {}) {
    this.clear();
    const built = buildModelMesh(model, images, { pixel: this.pixel });
    this.mesh = built.mesh;
    this.textures = built.textures;
    this.group.add(this.mesh);
    this.radius = built.radius;
    if (!keepView) this.frame(front);
    this.render();
  }

  frame(front) {
    const dir = front ? toThree(front).setY(0) : new Vector3(0, 0, 1);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize().applyAxisAngle(new Vector3(0, 1, 0), (28 * Math.PI) / 180);
    dir.y = Math.tan((20 * Math.PI) / 180);
    dir.normalize();
    const dist = this.fitDistance();
    this.autoFit = true;
    this.controls.target.set(0, 0, 0);
    this.camera.position.copy(dir.multiplyScalar(dist));
    this.controls.minDistance = this.radius * 1.2;
    this.controls.maxDistance = dist * 4;
    this.camera.near = this.radius * 0.02;
    this.camera.far = dist * 6;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  setBackground(hex) {
    this.scene.background = new Color(hex);
    this.render();
  }

  setPixel(on) {
    this.pixel = !!on;
    this.applyFilter();
    this.render();
  }

  applyFilter() {
    setTextureFilter(this.textures, this.pixel);
  }

  setAutoRotate(on) {
    this.controls.autoRotate = !!on;
    this.onAutoRotate?.(this.controls.autoRotate);
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this.controls.update();
      this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  stop() { this.running = false; }

  render() { this.renderer.render(this.scene, this.camera); }

  /** Square JPEG of the current view. */
  snapshot(size = 360) {
    const r = this.renderer, cam = this.camera;
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    r.render(this.scene, cam);
    const url = this.canvas.toDataURL('image/jpeg', 0.9);
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.resize();
    return url;
  }

  /** Square JPEG from the standard front-left view, for the collection grid. */
  snapshotFront(front, size = 360) {
    const pos = this.camera.position.clone(), tgt = this.controls.target.clone();
    this.camera.aspect = 1;
    this.frame(front);
    const url = this.snapshot(size);
    this.camera.position.copy(pos);
    this.controls.target.copy(tgt);
    this.controls.update();
    this.render();
    return url;
  }

  /** Binary glTF of the current model (y up). */
  exportGLB() {
    return new Promise((resolve, reject) => {
      if (!this.mesh) { reject(new Error('モデルがありません')); return; }
      new GLTFExporter().parse(this.mesh, (glb) => resolve(new Blob([glb], { type: 'model/gltf-binary' })), reject, { binary: true });
    });
  }
}
