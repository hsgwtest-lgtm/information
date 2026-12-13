// segment.js — on-device cut-out with MediaPipe Interactive Segmenter.
// Runs entirely in the browser; the model and runtime are downloaded once and
// then kept by the service worker. Tests can set window.__LPZ_TEST_SEGMENTER.

const MP_VERSION = '1.4.0';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/interactive_segmenter_v2/magic_touch/int8/1/interactive_segmentation.task';
const POSITIVE = 1, NEGATIVE = 2; // BrushMode

let loading = null;

export function loadSegmenter() {
  if (window.__LPZ_TEST_SEGMENTER) return Promise.resolve(window.__LPZ_TEST_SEGMENTER);
  if (!loading) {
    loading = (async () => {
      const mp = await import(`${MP_BASE}/vision_bundle.mjs`);
      const files = await mp.FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
      let seg;
      try {
        seg = await mp.InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' } });
      } catch (e) {
        console.warn('GPU delegate failed, using CPU', e);
        seg = await mp.InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' } });
      }
      return wrap(seg);
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

function wrap(seg) {
  let current = null;
  return {
    /** Runs the heavy encoder once per photo. */
    setImage(imageData, key) {
      if (current === key) return;
      seg.setImage(imageData);
      current = key;
    },
    /** seeds: [{x, y, mode}] in 0..1; returns a probability map {data, w, h}. */
    segment(seeds) {
      const strokes = seeds.map((s) => ({
        brushMode: s.mode === 2 ? NEGATIVE : POSITIVE,
        point: [{ x: s.x, y: s.y }],
        isCompleted: true,
      }));
      const mask = seg.segment(strokes);
      try {
        const raw = mask.hasUint8Array() && !mask.hasFloat32Array() ? Float32Array.from(mask.getAsUint8Array(), (v) => v / 255) : mask.getAsFloat32Array().slice();
        return { data: raw, w: mask.width, h: mask.height };
      } finally {
        mask.close();
      }
    },
  };
}
