// Bundled into ../vendor/vendor.js by build-vendor.sh (esbuild).
// Only what the app uses is exported, so the bundle stays small and fully offline.
export {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Group, Mesh,
  HemisphereLight, DirectionalLight,
  BufferGeometry, Float32BufferAttribute, MeshLambertMaterial,
  CanvasTexture, SRGBColorSpace, LinearFilter, NearestFilter, LinearMipmapLinearFilter,
  Vector3,
} from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
export { MeshoptSimplifier } from 'meshoptimizer/simplifier';
