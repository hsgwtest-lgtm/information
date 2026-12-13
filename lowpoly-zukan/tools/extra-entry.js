// Bundled into ../vendor/extra.js by build-vendor.sh (esbuild). Loaded only when the
// BOX view or the GIF maker opens: physics (cannon-es), convex hulls (quickhull3d),
// GIF encoding (gifenc). All MIT licensed.
export { World, Body, Vec3, Box, Plane, ConvexPolyhedron, Material, ContactMaterial, Quaternion as CQuaternion } from 'cannon-es';
export { default as quickhull } from 'quickhull3d';
export { GIFEncoder, quantize, applyPalette } from 'gifenc';
