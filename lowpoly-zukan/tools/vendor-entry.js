// Bundled into ../vendor/vendor.js by build-vendor.sh (esbuild).
// Only what the app uses is exported, so the bundle stays small and fully offline.
export {
  Scene, PerspectiveCamera, WebGLRenderer, WebGLRenderTarget, Color, Group, Mesh, Object3D,
  HemisphereLight, DirectionalLight,
  BufferGeometry, Float32BufferAttribute, PlaneGeometry, BoxGeometry, CircleGeometry,
  MeshLambertMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, LinearFilter, NearestFilter, LinearMipmapLinearFilter, RepeatWrapping,
  Vector2, Vector3, Quaternion, Raycaster,
} from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
export { MeshoptSimplifier } from 'meshoptimizer/simplifier';
