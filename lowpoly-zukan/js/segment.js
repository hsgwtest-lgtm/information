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
      const make = (delegate) => mp.InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate } });
      let seg, delegate = 'GPU';
      try {
        seg = await make('GPU');
      } catch (e) {
        console.warn('GPU delegate failed, using CPU', e);
        delegate = 'CPU';
        seg = await make('CPU');
      }
      return wrap(seg, delegate, make);
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

function wrap(seg, delegate, make) {
  let current = null, image = null;
  const api = {
    get delegate() { return delegate; },
    /** Runs the heavy encoder once per photo. */
    setImage(imageData, key) {
      if (current === key) return;
      seg.setImage(imageData);
      current = key;
      image = imageData;
    },
    /** If the GPU path answers with a flat mask, switch to the CPU path for good. */
    async fallbackToCPU() {
      if (delegate === 'CPU') return false;
      const cpu = await make('CPU');
      try { seg.close?.(); } catch {}
      seg = cpu;
      delegate = 'CPU';
      if (image) seg.setImage(image);
      return true;
    },
    /** seeds: [{x, y, mode}] in 0..1; returns the raw output map {data, w, h}. */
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
  return api;
}
