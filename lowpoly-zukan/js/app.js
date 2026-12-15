// app.js — screens and flow of ローポリ図鑑.
import * as R from './recon.js';
import { resample, cleanMask, maskStats, maskArea, maskBBox, packBits, unpackBits } from './mask.js';
import { fillOutside, objectColor, pickBackground, nextBackground } from './paint.js';
import { Camera } from './capture.js';
import { loadSegmenter } from './segment.js';
import { Viewer } from './viewer.js';
import { BoxView } from './box.js';
import { GifMaker } from './gif.js';
import { MOTIONS, motionById } from './motion.js';
import { planCraft, toSTL, toPDF } from './craft.js';
import * as db from './db.js';
import { MeshoptSimplifier } from '../vendor/vendor.js';

const SLOTS = 8;          // shots around the object
const SEG_SIDE = 512;     // silhouette / segmentation frame (longest side)
const PHOTO_SIDE = 1024;  // stored photo (longest side)
const LOOSE = [
  { label: 'きっちり', tolerance: 0, dilate: 0.004 },
  { label: 'ふつう', tolerance: 0, dilate: 0.012 },
  { label: 'ゆるめ', tolerance: 1, dilate: 0.012 },
  { label: 'かなりゆるめ', tolerance: 1, dilate: 0.03 },
];
const DEFAULTS = { faces: 300, loose: 1, tex: 128, pixel: false, dir: 'right', tilt: -15, bright: true, shape: 'box' };
const STEEP = 50; // degrees of looking down that count as a shot from above

const $ = (s) => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(3, '0');
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const titleOf = (it) => it.name || `No.${pad(it.no)}`;

const state = { screen: 'home', items: [], index: 0, mode: 'draft', curYaw: null, curPitch: null };
let session = null;
let viewer = null;
const camera = new Camera($('#video'));

// ------------------------------------------------------------------ ui bits

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  state.screen = id;
  if (viewer) { if (id === 'viewer') viewer.start(); else viewer.stop(); }
  if (id === 'home' && homeView === 'box') openBox(); else box?.stop();
  if (id !== 'gif') gif?.stop();
}

let toastTimer = 0;
function toast(msg, ms = 2800) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

function busy(text) {
  if (text) { $('#busyText').textContent = text; $('#busy').hidden = false; }
  else $('#busy').hidden = true;
}

/** Pixel dialog instead of the browser's confirm / prompt. With `input` it asks for text. */
function ask(text, { yes = 'はい', no = 'いいえ', danger = false, input = null } = {}) {
  return new Promise((resolve) => {
    const box = $('#ask'), form = $('#askForm'), inp = $('#askInput'), y = $('#askYes'), n = $('#askNo');
    $('#askText').textContent = text;
    y.textContent = yes;
    n.textContent = no;
    y.classList.toggle('btn-danger', danger);
    y.classList.toggle('btn-primary', !danger);
    inp.hidden = input == null;
    if (input != null) inp.value = input;
    $('#toast').classList.remove('show');
    box.hidden = false;
    const done = (v) => {
      box.hidden = true;
      form.onsubmit = null;
      n.onclick = null;
      resolve(v);
    };
    form.onsubmit = (e) => { e.preventDefault(); done(input == null ? true : inp.value); };
    n.onclick = () => done(input == null ? false : null);
    setTimeout(() => (input != null ? inp.focus() : y.focus()), 30);
  });
}

function setRadio(group, value) {
  for (const b of group.querySelectorAll('[role="radio"]')) {
    b.setAttribute('aria-checked', String((b.dataset.v ?? b.dataset.mode) === String(value)));
  }
}

function rangeFill(input) {
  const p = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty('--fill', `${p}%`);
}

function ensureViewer() {
  if (!viewer) {
    viewer = new Viewer($('#gl'));
    viewer.onAutoRotate = (on) => $('#vwSpin').setAttribute('aria-pressed', String(on));
  }
  return viewer;
}

// ---------------------------------------------------------- canvas helpers

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を作れませんでした'))), type, quality));
}

function dataURLToBlob(url) {
  const [head, b64] = url.split(',');
  const bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: head.match(/:(.*?);/)[1] });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画像を読み込めませんでした'));
    img.src = src;
  });
}

async function blobToCanvas(blob, maxSide = Infinity) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvasOf(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const blobURLs = new Map();
function urlOf(blob) {
  if (!blob) return '';
  let u = blobURLs.get(blob);
  if (!u) { u = URL.createObjectURL(blob); blobURLs.set(blob, u); }
  return u;
}

// ------------------------------------------------------------------ shots

function newSession(kind) {
  return {
    kind, shots: [], yaw0: null, sensor: kind === 'camera', params: { ...DEFAULTS },
    bg: null, itemId: null, model: null, images: null, used: [], views: [], viewsKey: '', front: null, refCanvas: null,
  };
}

function makeShot(photo, ori, fr = photo.focalRatio || null) {
  const k = Math.min(1, SEG_SIDE / Math.max(photo.width, photo.height));
  return {
    id: uid(), photo, ori, fr,
    basis: ori ? R.basisFromOrientation(ori.alpha, ori.beta, ori.gamma, ori.screen) : null,
    rel: null,
    fw: Math.max(16, Math.round(photo.width * k)),
    fh: Math.max(16, Math.round(photo.height * k)),
    seeds: [{ x: 0.5, y: 0.5, mode: 1 }], seedsDefault: true,
    mask: null, maskVer: 0, use: true, status: 'wait',
    tex: new Map(), ov: null, ovVer: -1, frameData: null, tile: null,
  };
}

/** Focal length in pixels of the shot's working frame. */
function focalOf(s) {
  return s.fr ? s.fr * Math.max(s.fw, s.fh) : R.focalFor(s.fw, s.fh);
}

function frameData(shot) {
  if (!shot.frameData) {
    const c = canvasOf(shot.fw, shot.fh);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shot.photo, 0, 0, shot.fw, shot.fh);
    shot.frameData = ctx.getImageData(0, 0, shot.fw, shot.fh);
  }
  return shot.frameData;
}

function overlayOf(shot) {
  if (shot.ov && shot.ovVer === shot.maskVer) return shot.ov;
  const c = canvasOf(shot.fw, shot.fh), ctx = c.getContext('2d');
  const W = shot.fw, H = shot.fh;
  const img = ctx.createImageData(W, H), d = img.data, m = shot.mask;
  for (let i = 0; i < m.length; i++) {
    const x = i % W, y = (i / W) | 0;
    if (!m[i]) { d[4 * i + 3] = 130; continue; }
    const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || !m[i - 1] || !m[i + 1] || !m[i - W] || !m[i + W];
    d[4 * i] = edge ? 255 : 65; d[4 * i + 1] = edge ? 205 : 166; d[4 * i + 2] = edge ? 117 : 246;
    d[4 * i + 3] = edge ? 255 : 105;
  }
  ctx.putImageData(img, 0, 0);
  shot.ov = c; shot.ovVer = shot.maskVer;
  return c;
}

function drawShot(ctx, shot, w, h) {
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(shot.photo, 0, 0, w, h);
  if (shot.mask) ctx.drawImage(overlayOf(shot), 0, 0, w, h);
}

// ------------------------------------------------------------------- home

async function loadItems() {
  for (const u of blobURLs.values()) URL.revokeObjectURL(u);
  blobURLs.clear();
  try { state.items = await db.allItems(); }
  catch (e) { console.error(e); state.items = []; toast('図鑑を読み込めませんでした'); }
  boxDirty = true;
  renderHome();
}

function renderHome() {
  $('#count').textContent = `${state.items.length}体`;
  $('#empty').hidden = state.items.length > 0;
  const grid = $('#grid');
  grid.replaceChildren();
  state.items.forEach((it, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.setAttribute('aria-label', `${titleOf(it)}を見る`);
    const pic = document.createElement('span');
    pic.className = 'pic';
    pic.style.background = it.bg;
    const img = document.createElement('img');
    img.alt = '';
    img.src = urlOf(it.thumb);
    pic.append(img);
    const no = document.createElement('span');
    no.className = 'tile-no';
    no.textContent = `No.${pad(it.no)}`;
    b.append(pic, no);
    if (it.name) {
      const nm = document.createElement('span');
      nm.className = 'tile-name';
      nm.textContent = it.name;
      b.append(nm);
    }
    b.addEventListener('click', () => openSaved(i));
    li.append(b);
    grid.append(li);
  });
}

const nextNo = () => state.items.reduce((m, it) => Math.max(m, it.no || 0), 0) + 1;

// ------------------------------------------------------------- BOX view

let homeView = (() => { try { return localStorage.getItem('lpz-home-view') === 'box' ? 'box' : 'list'; } catch { return 'list'; } })();
let box = null, boxDirty = true, boxBusy = false, boxCardIndex = -1;

function setHomeView(v) {
  homeView = v;
  try { localStorage.setItem('lpz-home-view', v); } catch {}
  $('#tabList').setAttribute('aria-selected', String(v === 'list'));
  $('#tabBox').setAttribute('aria-selected', String(v === 'box'));
  $('#listView').hidden = v !== 'list';
  $('#boxView').hidden = v !== 'box';
  if (v === 'box') openBox();
  else { box?.release(true); box?.stop(); $('#boxCard').hidden = true; }
}

async function openBox() {
  if (state.screen !== 'home' || homeView !== 'box' || boxBusy) return;
  const msg = $('#boxMsg');
  if (!box) {
    box = new BoxView($('#boxGl'));
    box.onSelect = showBoxCard;
    box.onRelease = () => { $('#boxCard').hidden = true; };
  }
  box.resize();
  if (boxDirty) {
    boxBusy = true;
    box.stop();
    $('#boxCard').hidden = true;
    if (!state.items.length) {
      box.clear();
      box.render();
      msg.textContent = 'まだ なにも入っていません。\n物を撮って 図鑑に入れると、ここで ころころ転がります。';
      msg.hidden = false;
      boxBusy = false;
      return;
    }
    msg.textContent = 'ならべています…';
    msg.hidden = false;
    try {
      const items = state.items.slice(0, 40);
      const list = [];
      for (const it of items) list.push({ id: it.id, model: it.model, images: await imagesOf(it), pixel: !!it.params?.pixel });
      await box.setItems(list, (i, n) => { msg.textContent = `ならべています… ${i} / ${n}`; });
      boxDirty = false;
      msg.hidden = true;
    } catch (e) {
      console.error(e);
      msg.textContent = '箱を作れませんでした';
    } finally {
      boxBusy = false;
    }
  }
  if (state.screen === 'home' && homeView === 'box' && !boxDirty) box.start();
}

function showBoxCard(i) {
  const it = state.items[i];
  if (!it) return;
  boxCardIndex = i;
  $('#boxCardTitle').textContent = `No.${pad(it.no)}${it.name ? `　${it.name}` : ''}`;
  const date = new Date(it.createdAt).toLocaleDateString('ja-JP');
  $('#boxCardMeta').textContent = `${date} ・ ${it.triangles}ポリゴン ・ 写真${it.shots}枚`;
  $('#boxCard').hidden = false;
}

$('#tabList').addEventListener('click', () => setHomeView('list'));
$('#tabBox').addEventListener('click', () => setHomeView('box'));
$('#boxShake').addEventListener('click', () => box?.shake());
$('#boxTilt').addEventListener('click', async () => {
  if (!box) return;
  if (box.tiltOn) {
    box.disableTilt();
  } else if (!(await box.enableTilt())) {
    toast('動きのセンサーを使えませんでした');
  } else {
    toast('iPhoneを かたむけると 転がります');
  }
  $('#boxTilt').setAttribute('aria-pressed', String(box.tiltOn));
  $('#boxTilt').textContent = box.tiltOn ? 'かたむき ON' : 'かたむけて遊ぶ';
  $('#boxTilt').classList.toggle('btn-primary', box.tiltOn);
});
$('#boxBack').addEventListener('click', () => box?.release());
$('#boxOpen').addEventListener('click', () => {
  const i = boxCardIndex;
  box?.release(true);
  $('#boxCard').hidden = true;
  openSaved(i);
});
$('#boxGif').addEventListener('click', () => {
  const it = state.items[boxCardIndex];
  box?.release(true);
  $('#boxCard').hidden = true;
  if (it) openGif(it, 'home');
});

$('#btnShoot').addEventListener('click', openCapture);
$('#pick').addEventListener('change', async (e) => {
  const files = [...e.target.files].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
  e.target.value = '';
  if (files.length < 3) { toast('物のまわりを一周して撮った写真を、撮った順に3枚以上（8枚ほど）選んでください', 4200); return; }
  busy('写真を読み込んでいます…');
  const s = newSession('photos');
  s.sensor = false;
  try {
    for (const f of files.slice(0, 24)) s.shots.push(makeShot(await blobToCanvas(f, PHOTO_SIDE), null));
  } catch (err) {
    busy(); toast(err.message || '写真を読み込めませんでした'); return;
  }
  busy();
  session = s;
  openReview();
});

// ---------------------------------------------------------------- capture

let tickId = 0, lastShotAt = 0, autoShoot = true;
const yawHist = [];
let ring = null;

const polar = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
};
const slotOf = (rel) => ((Math.round(rel / (360 / SLOTS)) % SLOTS) + SLOTS) % SLOTS;
const isSteepShot = (s) => !!s.basis && R.pitchOf(s.basis) < -STEEP;

function buildRing() {
  const NS = 'http://www.w3.org/2000/svg', svg = $('#ring'), R0 = 54;
  const slots = [];
  for (let k = 0; k < SLOTS; k++) {
    // the block shows where you stand: you start at the bottom, walking right moves it right
    const [x, y] = polar(R0, (k * 360) / SLOTS + 180);
    const p = document.createElementNS(NS, 'rect');
    p.setAttribute('x', (Math.round(x) - 8).toString());
    p.setAttribute('y', (Math.round(y) - 8).toString());
    p.setAttribute('width', '16');
    p.setAttribute('height', '16');
    p.setAttribute('class', 'slot');
    svg.append(p);
    slots.push(p);
  }
  const me = document.createElementNS(NS, 'rect');
  me.setAttribute('width', '10');
  me.setAttribute('height', '10');
  me.setAttribute('class', 'me');
  me.setAttribute('hidden', '');
  svg.append(me);
  ring = { slots, me };
}

function filledSlots() {
  const set = new Set();
  if (!session) return set;
  if (session.sensor && session.yaw0 != null) {
    for (const s of session.shots) if (s.rel != null && !isSteepShot(s)) set.add(slotOf(s.rel));
  } else {
    for (let i = 0; i < Math.min(SLOTS, session.shots.length); i++) set.add(slotOf((-i * 360) / SLOTS));
  }
  return set;
}

function drawRing() {
  if (!ring) buildRing();
  const filled = filledSlots();
  let rel = null;
  if (session?.sensor && session.yaw0 != null && state.curYaw != null) rel = R.wrapDeg(state.curYaw - session.yaw0);
  const cur = rel == null ? -1 : slotOf(rel);
  ring.slots.forEach((p, k) => {
    p.classList.toggle('on', filled.has(k));
    p.classList.toggle('next', k === cur && !filled.has(k));
  });
  if (rel == null) ring.me.setAttribute('hidden', '');
  else {
    // snap to whole units so the marker stays a crisp block
    const [x, y] = polar(54, rel + 180);
    ring.me.removeAttribute('hidden');
    ring.me.setAttribute('x', String(Math.round(x) - 5));
    ring.me.setAttribute('y', String(Math.round(y) - 5));
  }
}

function updateCaptureUI() {
  const n = session.shots.length, filled = filledSlots().size;
  const top = session.shots.some(isSteepShot);
  $('#capCount').textContent = session.sensor ? `${filled} / ${SLOTS}${top ? ' ＋上' : ''}` : `${n}枚`;
  $('#capUndo').disabled = n === 0;
  $('#capDone').disabled = n < 3;
  $('#capAuto').classList.toggle('invisible', !session.sensor);
  let hint;
  if (!n) hint = '物を まんなかの わくに入れて、まず1枚撮ります';
  else if (session.sensor) {
    const looking = state.curPitch != null && state.curPitch < -STEEP;
    hint = looking
      ? (top ? '真上からの写真は撮れています' : 'このままシャッターを押すと、真上からの写真になります')
      : filled >= SLOTS
        ? (top ? '一周と真上、そろいました。「完了」を押してください' : '一周できました。真上から1枚、低い位置から1〜2枚撮ると 形が良くなります（なくてもOK）')
        : autoShoot
          ? '物を わくに入れたまま 横へ歩きます。黄色くない所で止まると 自動で撮ります'
          : '物を わくに入れたまま 横へ歩き、黄色くない所で撮ります';
  } else {
    hint = n >= SLOTS ? '撮れました。「完了」を押してください' : '物を わくに入れたまま 右へ回りこみ、同じくらいの間隔で撮ります';
  }
  $('#capHint').textContent = hint;
  drawRing();
}

function openCapture() {
  session = newSession('camera');
  autoShoot = true;
  $('#capAuto').setAttribute('aria-pressed', 'true');
  $('#capIntro').hidden = false;
  $('#capStart').textContent = 'カメラとセンサーを許可して開始';
  show('capture');
  updateCaptureUI();
}

function stopCamera() {
  camera.stop();
  if (tickId) cancelAnimationFrame(tickId);
  tickId = 0;
  state.curYaw = null;
  state.curPitch = null;
  yawHist.length = 0;
}

function takeShot() {
  const photo = camera.grab(PHOTO_SIDE);
  if (!photo) { toast('カメラの準備ができていません'); return; }
  const shot = makeShot(photo, camera.orientation());
  if (shot.basis) {
    const yaw = R.yawOf(shot.basis);
    if (session.yaw0 == null) session.yaw0 = yaw;
    shot.rel = R.wrapDeg(yaw - session.yaw0);
  }
  session.shots.push(shot);
  lastShotAt = performance.now();
  const f = $('#flash');
  f.classList.remove('go');
  void f.offsetWidth;
  f.classList.add('go');
  navigator.vibrate?.(25);
  updateCaptureUI();
}

function maybeAutoShoot(yaw, now) {
  if (now - lastShotAt < 1000) return;
  if (state.curPitch != null && state.curPitch < -STEEP) return;
  const step = 360 / SLOTS, rel = R.wrapDeg(yaw - session.yaw0), k = slotOf(rel);
  if (filledSlots().has(k)) return;
  if (Math.abs(R.wrapDeg(rel - k * step)) > 8) return;
  if (!yawHist.length || now - yawHist[0][0] < 350) return;
  let lo = 0, hi = 0;
  for (const [, y] of yawHist) { const d = R.wrapDeg(y - yaw); if (d < lo) lo = d; if (d > hi) hi = d; }
  if (hi - lo > 2.5) return;
  takeShot();
}

function captureTick() {
  tickId = 0;
  if (state.screen !== 'capture' || !camera.stream) return;
  const ori = camera.orientation();
  if (ori) {
    const basis = R.basisFromOrientation(ori.alpha, ori.beta, ori.gamma, ori.screen);
    const yaw = R.yawOf(basis), now = performance.now();
    const wasSteep = state.curPitch != null && state.curPitch < -STEEP;
    state.curYaw = yaw;
    state.curPitch = R.pitchOf(basis);
    if (debugOn() && session && now - (session.oriLogAt || 0) > 100) {
      session.oriLogAt = now;
      (session.oriLog ||= []).push([Math.round(now), ori.alpha, ori.beta, ori.gamma, ori.screen]);
    }
    if (wasSteep !== state.curPitch < -STEEP) updateCaptureUI();
    yawHist.push([now, yaw]);
    while (yawHist.length > 2 && now - yawHist[0][0] > 450) yawHist.shift();
    if (autoShoot && session.sensor && session.yaw0 != null) maybeAutoShoot(yaw, now);
  } else { state.curYaw = null; state.curPitch = null; }
  drawRing();
  tickId = requestAnimationFrame(captureTick);
}

$('#capStart').addEventListener('click', async () => {
  const btn = $('#capStart');
  btn.disabled = true;
  try {
    await camera.start();
  } catch (e) {
    console.error(e);
    btn.disabled = false;
    toast(e?.name === 'NotAllowedError'
      ? 'カメラが許可されていません。設定で許可するか、「写真から」を使ってください'
      : 'カメラを起動できませんでした。「写真から」でも作れます', 4500);
    return;
  }
  btn.disabled = false;
  $('#capIntro').hidden = true;
  try {
    const t = camera.stream?.getVideoTracks()[0];
    session.camInfo = { label: t?.label || '', settings: t?.getSettings?.() || null, video: [camera.video.videoWidth, camera.video.videoHeight] };
  } catch (e) { console.warn(e); }
  if (session.yaw0 == null) session.sensor = camera.motion !== 'denied' && camera.motion !== 'unsupported';
  updateCaptureUI();
  setTimeout(() => {
    if (state.screen === 'capture' && session && session.yaw0 == null && !camera.hasSensor()) {
      session.sensor = false;
      updateCaptureUI();
    }
  }, 1600);
  if (!tickId) tickId = requestAnimationFrame(captureTick);
});

$('#capCancel').addEventListener('click', () => { stopCamera(); session = null; show('home'); });
$('#capClose').addEventListener('click', async () => {
  if (session.shots.length && !(await ask('撮った写真を消して戻りますか？', { yes: '消して戻る', no: 'つづける', danger: true }))) return;
  stopCamera();
  session = null;
  show('home');
});
$('#capUndo').addEventListener('click', () => {
  session.shots.pop();
  if (!session.shots.some((s) => s.basis)) session.yaw0 = null;
  updateCaptureUI();
});
$('#capAuto').addEventListener('click', () => {
  autoShoot = !autoShoot;
  $('#capAuto').setAttribute('aria-pressed', String(autoShoot));
  updateCaptureUI();
});
$('#shutter').addEventListener('click', takeShot);
$('#capDone').addEventListener('click', () => {
  stopCamera();
  session.sensor = session.shots.length > 0 && session.shots.every((s) => s.basis);
  openReview();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || state.screen !== 'capture' || !camera.stream) return;
  if (camera.stream.getVideoTracks().every((t) => t.readyState === 'ended')) {
    stopCamera();
    $('#capStart').textContent = 'カメラを再開';
    $('#capIntro').hidden = false;
  }
});

// ----------------------------------------------------------- segmentation

let segRun = null;

function setBanner(kind, text, spin = false, action = null) {
  const b = $('#segStatus');
  b.className = `msg banner ${kind}`;
  b.replaceChildren();
  if (spin) {
    const s = document.createElement('span');
    s.className = 'spinner';
    s.setAttribute('aria-hidden', 'true');
    b.append(s);
  }
  const box = document.createElement('div');
  const p = document.createElement('p');
  p.style.margin = '0';
  p.textContent = text;
  box.append(p);
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm';
    btn.textContent = action.label;
    btn.addEventListener('click', action.run);
    box.append(btn);
  }
  b.append(box);
}

let flatCount = 0;

// Points near the middle to try when the middle alone does not give a clean object
// (the middle can land on a hole, a shiny spot or the table just below the object).
const RETRY_POINTS = [[0.5, 0.44], [0.5, 0.56], [0.44, 0.5], [0.56, 0.5], [0.5, 0.38], [0.5, 0.62], [0.42, 0.44], [0.58, 0.44], [0.42, 0.56], [0.58, 0.56]];

/** How much a cut-out looks like one object in the middle: 1 good, below 0 unusable. */
function maskQuality(mask, W, H) {
  const a = maskArea(mask) / (W * H);
  if (a < 0.003 || a > 0.95) return -1;
  let edge = 0, n = 0;
  for (let x = 0; x < W; x++) { edge += mask[x] + mask[(H - 1) * W + x]; n += 2; }
  for (let y = 0; y < H; y++) { edge += mask[y * W] + mask[y * W + W - 1]; n += 2; }
  const middle = mask[(H >> 1) * W + (W >> 1)] ? 1 : 0.75;
  const size = a < 0.015 ? a / 0.015 : a > 0.6 ? Math.max(0.2, 1 - (a - 0.6) * 2) : 1;
  return middle * size * (1 - Math.min(1, (4 * edge) / n));
}

async function runSegment(seg, shot) {
  seg.setImage(frameData(shot), shot.id);
  let out = seg.segment(shot.seeds);
  let st = maskStats(out.data, out.w, out.h, shot.seeds);
  if (st.max - st.min < 1e-3 && seg.fallbackToCPU && ++flatCount >= 1) {
    // flat answer: the GPU path did not work on this device, try the CPU path
    if (await seg.fallbackToCPU()) {
      seg.setImage(frameData(shot), shot.id);
      out = seg.segment(shot.seeds);
      st = maskStats(out.data, out.w, out.h, shot.seeds);
    }
  }
  const W = shot.fw, H = shot.fh;
  let mask = cleanMask(resample(out.data, out.w, out.h, W, H), W, H, shot.seeds);
  let q = maskQuality(mask, W, H), tries = 0;
  if (shot.seedsDefault && q < 0.6) {
    // The image is already encoded, so each extra point is cheap: keep the best.
    for (const [x, y] of RETRY_POINTS) {
      const seeds = [{ x, y, mode: 1 }];
      const o = seg.segment(seeds);
      const m = cleanMask(resample(o.data, o.w, o.h, W, H), W, H, seeds);
      const qq = maskQuality(m, W, H);
      tries++;
      if (qq > q + 0.05) { q = qq; mask = m; shot.seeds = seeds; out = o; st = maskStats(o.data, o.w, o.h, seeds); }
      if (q >= 0.9) break;
    }
  }
  const f = (v) => (Number.isFinite(v) ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(3)) : String(v));
  shot.diag = `${seg.delegate || '-'} ${out.w}x${out.h} 範囲${f(st.min)}〜${f(st.max)} 点${f(st.seed)} 端${f(st.border)}${tries ? ` 再試行${tries}` : ''}`;
  shot.mask = mask;
  shot.maskVer++;
  const a = maskArea(shot.mask), all = W * H;
  shot.status = a > all * 0.003 && a < all * 0.95 ? 'ok' : 'fail';
}

async function segmentPending() {
  const mine = session;
  const pending = () => mine.shots.filter((s) => s.status === 'wait');
  if (!pending().length) { summarize(); return; }
  setBanner('info', '切り抜きAIを準備しています。初回だけ30MBほど読み込みます…', true);
  let seg;
  try {
    seg = await loadSegmenter();
  } catch (e) {
    console.error(e);
    setBanner('error', '切り抜きAIを読み込めませんでした。通信できる場所で、もう一度お試しください。', false,
      { label: 'もう一度読み込む', run: () => { if (!segRun) segRun = segmentPending().finally(() => { segRun = null; }); } });
    return;
  }
  let done = 0, list;
  while (session === mine && (list = pending()).length) {
    const shot = list[0];
    setBanner('info', `切り抜いています… ${done + 1} / ${done + list.length}`, true);
    await frame();
    try { await runSegment(seg, shot); } catch (e) { console.error(e); shot.status = 'fail'; shot.diag = `エラー: ${e.message || e}`; }
    done++;
    refreshTile(shot);
    updateBuild();
  }
  if (session === mine) summarize();
}

function summarize() {
  if (!session) return;
  const use = session.shots.filter((s) => s.use);
  const ok = use.filter((s) => s.status === 'ok').length, bad = use.filter((s) => s.status === 'fail').length;
  const diag = use.find((s) => s.status === 'fail' && s.diag)?.diag;
  const tail = diag ? `\n（診断: ${diag}）` : '';
  if (ok < 3) setBanner('error', `使える切り抜きが${ok}枚です。3枚以上必要です。写真をタップして直してください。${tail}`);
  else if (bad) setBanner('error', `うまく切り抜けなかった写真が${bad}枚あります。タップして直すか、使わない設定にしてください。${tail}`);
  else setBanner('success', `${ok}枚とも切り抜けました。青い部分が物になっていればOKです。`);
  updateBuild();
}

function updateBuild() {
  const ok = session.shots.filter((s) => s.use && s.status === 'ok').length;
  $('#btnBuild').disabled = ok < 3;
}

// ----------------------------------------------------------------- review

function openReview(from = 'start') {
  state.reviewFrom = from;
  show('review');
  renderReview();
  if (!segRun) segRun = segmentPending().finally(() => { segRun = null; });
}

function renderReview() {
  const ul = $('#revGrid');
  ul.replaceChildren();
  session.shots.forEach((shot, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rev-tile';
    const cv = canvasOf(240, Math.round((240 * shot.fh) / shot.fw));
    const badge = document.createElement('span');
    const no = document.createElement('span');
    no.className = 'rev-no';
    no.textContent = String(i + 1);
    b.append(cv, badge, no);
    b.addEventListener('click', () => openEditor(i));
    li.append(b);
    ul.append(li);
    shot.tile = { b, cv, badge };
    refreshTile(shot);
  });
  updateBuild();
}

function refreshTile(shot) {
  const t = shot.tile;
  if (!t) return;
  drawShot(t.cv.getContext('2d'), shot, t.cv.width, t.cv.height);
  const [cls, txt] = !shot.use ? ['off', '使わない'] : shot.status === 'ok' ? ['ok', 'OK'] : shot.status === 'fail' ? ['fail', '要確認'] : ['', '切り抜き中'];
  t.badge.className = `rev-badge ${cls}`;
  t.badge.textContent = txt;
  t.b.classList.toggle('off', !shot.use);
  t.b.setAttribute('aria-label', `写真${session.shots.indexOf(shot) + 1}：${txt}。タップして直す`);
}

$('#revBack').addEventListener('click', async () => {
  if (state.reviewFrom === 'viewer' && session?.model) { openDraft(true); return; }
  if (!(await ask('撮った写真を消して図鑑に戻りますか？', { yes: '消して戻る', no: 'やめる', danger: true }))) return;
  session = null;
  show('home');
});
$('#btnBuild').addEventListener('click', async () => {
  busy('ローポリにしています…');
  await frame();
  try {
    rebuild(false);
  } catch (e) {
    console.error(e);
    busy();
    toast(e.message || '作れませんでした', 4200);
    return;
  }
  busy();
  openDraft(false);
});

// ----------------------------------------------------------------- editor

let edIndex = 0, edMode = 1;

function openEditor(i) {
  edIndex = i;
  show('editor');
  requestAnimationFrame(drawEditor);
}

function drawEditor() {
  const shot = session?.shots[edIndex];
  if (!shot || state.screen !== 'editor') return;
  const stage = $('#edStage'), cv = $('#edCanvas');
  const k = Math.min(stage.clientWidth / shot.fw, stage.clientHeight / shot.fh);
  const cw = Math.max(1, Math.floor(shot.fw * k)), ch = Math.max(1, Math.floor(shot.fh * k));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  cv.style.width = `${cw}px`;
  cv.style.height = `${ch}px`;
  const ctx = cv.getContext('2d');
  drawShot(ctx, shot, cv.width, cv.height);
  for (const s of shot.seeds) {
    // a square block: yellow = object, red with a cross = background
    const u = 4 * dpr, x = Math.round(s.x * cv.width), y = Math.round(s.y * cv.height);
    ctx.fillStyle = '#1a1c2c';
    ctx.fillRect(x - 4 * u, y - 4 * u, 8 * u, 8 * u);
    ctx.fillStyle = s.mode === 2 ? '#b13e53' : '#ffcd75';
    ctx.fillRect(x - 3 * u, y - 3 * u, 6 * u, 6 * u);
    if (s.mode === 2) {
      ctx.fillStyle = '#f4f4f4';
      for (let k = -2; k <= 1; k++) {
        ctx.fillRect(x + k * u, y + k * u, u, u);
        ctx.fillRect(x - (k + 1) * u, y + k * u, u, u);
      }
    } else {
      ctx.fillStyle = '#1a1c2c';
      ctx.fillRect(x - u, y - u, 2 * u, 2 * u);
    }
  }
  if (!shot.use) {
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#f4f4f4';
    ctx.font = `${16 * dpr}px DotGothic16, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('この写真は使いません', cv.width / 2, cv.height / 2);
  }
  $('#edPos').textContent = `${edIndex + 1} / ${session.shots.length}`;
  $('#edUse').textContent = shot.use ? '使わない' : '使う';
  $('.ed-tools .hint').textContent = shot.status === 'fail' && shot.diag
    ? `うまく切り抜けませんでした。物の上をタップしてください。（診断: ${shot.diag}）`
    : '写真の上をタップして指定します。';
  $('#edPrev').hidden = edIndex === 0;
  $('#edNext').hidden = edIndex === session.shots.length - 1;
}

async function resegment(shot) {
  let seg;
  const slow = setTimeout(() => busy('切り抜きAIを準備しています…'), 250);
  try { seg = await loadSegmenter(); }
  catch { clearTimeout(slow); busy(); toast('切り抜きAIを読み込めませんでした'); return; }
  clearTimeout(slow);
  busy();
  try { await runSegment(seg, shot); } catch (e) { console.error(e); shot.status = 'fail'; shot.diag = `エラー: ${e.message || e}`; }
  drawEditor();
  refreshTile(shot);
}

$('#edCanvas').addEventListener('click', (e) => {
  const shot = session?.shots[edIndex];
  if (!shot) return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (x < 0 || y < 0 || x > 1 || y > 1) return;
  if (edMode === 1 && shot.seedsDefault) shot.seeds = [];
  shot.seedsDefault = false;
  shot.seeds.push({ x, y, mode: edMode });
  shot.use = true;
  resegment(shot);
});
$('.ed-tools .segmented').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  edMode = Number(b.dataset.mode);
  setRadio(e.currentTarget, edMode);
});
$('#edReset').addEventListener('click', () => {
  const shot = session.shots[edIndex];
  shot.seeds = [{ x: 0.5, y: 0.5, mode: 1 }];
  shot.seedsDefault = true;
  resegment(shot);
});
$('#edUse').addEventListener('click', () => {
  const shot = session.shots[edIndex];
  shot.use = !shot.use;
  drawEditor();
  refreshTile(shot);
});
$('#edPrev').addEventListener('click', () => { if (edIndex > 0) { edIndex--; drawEditor(); } });
$('#edNext').addEventListener('click', () => { if (edIndex < session.shots.length - 1) { edIndex++; drawEditor(); } });
const leaveEditor = () => { show('review'); summarize(); };
$('#edBack').addEventListener('click', leaveEditor);
$('#edDone').addEventListener('click', leaveEditor);
window.addEventListener('resize', () => { if (state.screen === 'editor') drawEditor(); });

// ------------------------------------------------------------------ build

function currentViews() {
  const used = session.shots.filter((s) => s.use && s.status === 'ok' && s.mask);
  const key = `${used.map((s) => `${s.id}:${s.maskVer}`).join('|')}|${session.sensor}|${session.params.dir}|${session.params.tilt}`;
  if (key !== session.viewsKey) {
    const n = used.length, sign = session.params.dir === 'left' ? 1 : -1;
    const pairs = used
      .map((s, i) => [s, R.prepareView(s.mask, s.fw, s.fh, session.sensor ? s.basis : R.basisFromYaw((sign * i * 360) / n, session.params.tilt), { focal: focalOf(s) })])
      .filter(([, v]) => v);
    session.used = pairs.map((p) => p[0]);
    session.views = pairs.map((p) => p[1]);
    session.viewsKey = key;
    // where each photo was taken from is worked out once per set of photos
    if (session.views.length >= 3) R.calibrate(session.views);
    session.exposure = exposureFor(session.used);
  }
  return session.views;
}

/** Share of each texture pixel covered by the object, eased so mixed edge pixels fade out. */
function coverage(mask, W, H, tw, th) {
  const a = new Float32Array(tw * th), sx = W / tw, sy = H / th;
  for (let y = 0; y < th; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < tw; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let s = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < H; yy++) for (let xx = x0; xx < x1 && xx < W; xx++) { s += mask[yy * W + xx]; n++; }
      const v = n ? s / n : 0;
      a[y * tw + x] = v >= 0.999 ? 1 : Math.max(0, (v - 0.3) / 0.7);
    }
  }
  return a;
}

/**
 * One brightness curve for the whole set (so faces from different photos match):
 * lift captures taken in a dim place. Judged on the whole frame, not on the
 * object, so a black camera stays black instead of turning grey. Measured on
 * each pixel's brightest channel, so a vivid red is not mistaken for a dark one.
 */
function exposureFor(shots) {
  let sum = 0, n = 0;
  for (const s of shots) {
    const d = frameData(s).data;
    for (let i = 0; i < d.length; i += 4 * 7) {
      sum += Math.max(d[i], d[i + 1], d[i + 2]) / 255;
      n++;
    }
  }
  const mean = n ? sum / n : 1;
  const e = mean > 0.02 && mean < 0.45 ? Math.max(0.6, Math.log(0.5) / Math.log(mean)) : 1;
  return Math.round(e * 100) / 100;
}

/** Mask coverage (0..1) of each texture pixel for the crop x0,y0,cw,ch of the mask. */
function cropCoverage(mask, W, H, x0, y0, cw, ch, tw, th) {
  const a = new Float32Array(tw * th);
  const at = (x, y) => mask[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < th; y++) {
    const fy = y0 + ((y + 0.5) * ch) / th - 0.5, iy = Math.floor(fy), ty = fy - iy;
    for (let x = 0; x < tw; x++) {
      const fx = x0 + ((x + 0.5) * cw) / tw - 0.5, ix = Math.floor(fx), tx = fx - ix;
      const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
      a[y * tw + x] = v >= 0.999 ? 1 : Math.max(0, (v - 0.3) / 0.7);
    }
  }
  return a;
}

/** Texture from the part of the photo around the object (not the whole frame), so it stays sharp. */
function textureOf(shot, size, exposure = 1) {
  const key = `${size}:${shot.maskVer}:${exposure}`;
  if (shot.tex.has(key)) return shot.tex.get(key);
  const W = shot.fw, H = shot.fh;
  const bb = maskBBox(shot.mask, W, H) || { x0: 0, y0: 0, x1: W, y1: H };
  const mx = (bb.x1 - bb.x0) * 0.08 + 4, my = (bb.y1 - bb.y0) * 0.08 + 4;
  const x0 = Math.max(0, Math.floor(bb.x0 - mx)), y0 = Math.max(0, Math.floor(bb.y0 - my));
  const x1 = Math.min(W, Math.ceil(bb.x1 + mx)), y1 = Math.min(H, Math.ceil(bb.y1 + my));
  const cw = x1 - x0, ch = y1 - y0, k = size / Math.max(cw, ch);
  const tw = Math.max(8, Math.round(cw * k)), th = Math.max(8, Math.round(ch * k));
  const sx = shot.photo.width / W, sy = shot.photo.height / H;
  const c = canvasOf(tw, th), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(shot.photo, x0 * sx, y0 * sy, cw * sx, ch * sy, 0, 0, tw, th);
  const img = ctx.getImageData(0, 0, tw, th);
  fillOutside(img.data, cropCoverage(shot.mask, W, H, x0, y0, cw, ch, tw, th), tw, th);
  if (exposure !== 1) {
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * (i / 255) ** exposure);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  }
  ctx.putImageData(img, 0, 0);
  c.crop = { x0, y0, w: cw, h: ch };
  for (const old of [...shot.tex.keys()]) if (!old.split(':')[1] || old.split(':')[1] !== String(shot.maskVer)) shot.tex.delete(old);
  shot.tex.set(key, c);
  return c;
}

function refThumb(shot) {
  const c = canvasOf(240, 240), ctx = c.getContext('2d');
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, 0, 240, 240);
  const bb = maskBBox(shot.mask, shot.fw, shot.fh);
  const k = shot.photo.width / shot.fw;
  if (!bb) { ctx.drawImage(shot.photo, 0, 0, 240, 240); return c; }
  const cx = ((bb.x0 + bb.x1) / 2) * k, cy = ((bb.y0 + bb.y1) / 2) * k;
  const side = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * k * 1.3;
  const sx = cx - side / 2, sy = cy - side / 2;
  // clip the source rectangle to the photo (some browsers refuse out-of-range sources)
  const x0 = Math.max(0, sx), y0 = Math.max(0, sy);
  const x1 = Math.min(shot.photo.width, sx + side), y1 = Math.min(shot.photo.height, sy + side);
  const s = 240 / side;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(shot.photo, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * s, (y0 - sy) * s, (x1 - x0) * s, (y1 - y0) * s);
  return c;
}

function rebuild(keepView = true) {
  const views = currentViews();
  if (views.length < 3) throw new Error('使える写真が3枚以上必要です');
  const p = session.params, L = LOOSE[p.loose];
  const boxy = p.shape !== 'round';
  const model = R.buildModel(views, MeshoptSimplifier, {
    faces: p.faces, tolerance: L.tolerance, dilate: L.dilate, calibrated: true, regularize: p.regularize,
    // things stand on something: flat bottom. Boxy things also get a flat lid and flat sides.
    ground: true, lid: boxy, smooth: 1, panels: boxy ? 60 : 0, flat: 0.009,
    // the photos themselves, to skip glare when choosing which photo paints each face
    colors: session.used.map((s) => { const d = frameData(s); return { data: d.data, W: s.fw, H: s.fh }; }),
  });
  const exposure = p.bright ? session.exposure || 1 : 1;
  const map = new Map(), images = [];
  for (const g of model.groups) {
    if (!map.has(g.view)) { map.set(g.view, images.length); images.push(textureOf(session.used[g.view], p.tex, exposure)); }
    g.tex = map.get(g.view);
    // texture coordinates: whole frame → the cropped texture
    const shot = session.used[g.view], { x0, y0, w, h } = images[g.tex].crop;
    for (let k = g.start; k < g.start + g.count; k++) {
      const px = model.uvs[2 * k] * shot.fw, py = (1 - model.uvs[2 * k + 1]) * shot.fh;
      model.uvs[2 * k] = (px - x0) / w;
      model.uvs[2 * k + 1] = 1 - (py - y0) / h;
    }
  }
  session.model = model;
  session.images = images;
  const first = session.used[0];
  if (!session.bg) {
    const fd = frameData(first);
    session.bg = pickBackground(objectColor(fd.data, first.mask, first.fw, first.fh), session.shots.length + first.fw);
  }
  const f = views[0].basis.f;
  session.front = [-f[0], -f[1], -f[2]];
  session.refCanvas = refThumb(first);
  const v = ensureViewer();
  v.setModel(model, images, { front: session.front, keepView });
  v.setBackground(session.bg);
  v.setPixel(p.pixel);
  $('#refImg').src = session.refCanvas.toDataURL('image/jpeg', 0.85);
}

// ----------------------------------------------------------------- viewer

function setPanel() {
  const draft = state.mode === 'draft';
  $('#draftPanel').hidden = !draft;
  $('#draftBar').hidden = !draft;
  $('#savedPanel').hidden = draft;
  $('#pill').hidden = draft;
  $('#itemPrev').hidden = draft || state.index <= 0;
  $('#itemNext').hidden = draft || state.index >= state.items.length - 1;
  if (draft) {
    $('#vwTitle').textContent = session?.itemId ? '調整' : 'できあがり';
    $('#btnSave').textContent = session?.itemId ? '上書き保存' : '図鑑に入れる';
  } else {
    const it = state.items[state.index];
    $('#vwTitle').textContent = it ? titleOf(it) : '';
  }
}

function syncControls() {
  const p = session.params;
  const faces = $('#ctlFaces'), loose = $('#ctlLoose');
  faces.value = p.faces;
  $('#ctlFacesOut').textContent = String(p.faces);
  loose.value = p.loose;
  $('#ctlLooseOut').textContent = LOOSE[p.loose].label;
  rangeFill(faces);
  rangeFill(loose);
  setRadio($('#ctlTex'), p.tex);
  setRadio($('#ctlDir'), p.dir);
  setRadio($('#ctlTilt'), p.tilt);
  setRadio($('#ctlShape'), p.shape === 'round' ? 'round' : 'box');
  $('#noSensor').hidden = session.sensor;
  $('#ctlPixel').checked = p.pixel;
  $('#ctlBright').checked = p.bright !== false;
}

function openDraft(keep) {
  state.mode = 'draft';
  show('viewer');
  setPanel();
  syncControls();
  if (keep && session?.model) {
    viewer.setBackground(session.bg);
    $('#refImg').src = session.refCanvas.toDataURL('image/jpeg', 0.85);
  }
  viewer.resize();
  viewer.setAutoRotate(true);
}

let rebuildTimer = 0;
function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  $('#vwBusy').hidden = false;
  rebuildTimer = setTimeout(async () => {
    await frame();
    try { rebuild(true); } catch (e) { console.error(e); toast(e.message || '作り直せませんでした'); }
    $('#vwBusy').hidden = true;
  }, 180);
}

$('#ctlFaces').addEventListener('input', (e) => {
  session.params.faces = Number(e.target.value);
  $('#ctlFacesOut').textContent = e.target.value;
  rangeFill(e.target);
  scheduleRebuild();
});
$('#ctlLoose').addEventListener('input', (e) => {
  session.params.loose = Number(e.target.value);
  $('#ctlLooseOut').textContent = LOOSE[session.params.loose].label;
  rangeFill(e.target);
  scheduleRebuild();
});
$('#ctlTex').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  session.params.tex = Number(b.dataset.v);
  setRadio(e.currentTarget, session.params.tex);
  scheduleRebuild();
});
$('#ctlDir').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  session.params.dir = b.dataset.v;
  setRadio(e.currentTarget, session.params.dir);
  scheduleRebuild();
});
$('#ctlTilt').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  session.params.tilt = Number(b.dataset.v);
  setRadio(e.currentTarget, session.params.tilt);
  scheduleRebuild();
});
$('#ctlShape').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  session.params.shape = b.dataset.v;
  setRadio(e.currentTarget, session.params.shape);
  scheduleRebuild();
});
$('#ctlBright').addEventListener('change', (e) => {
  session.params.bright = e.target.checked;
  scheduleRebuild();
});
$('#ctlPixel').addEventListener('change', (e) => {
  session.params.pixel = e.target.checked;
  viewer.setPixel(session.params.pixel);
});
$('#btnBg').addEventListener('click', () => {
  session.bg = nextBackground(session.bg);
  viewer.setBackground(session.bg);
});
$('#btnRecut').addEventListener('click', () => openReview('viewer'));
$('#btnSave').addEventListener('click', saveDraft);
$('#vwSpin').addEventListener('click', () => viewer.setAutoRotate(!viewer.controls.autoRotate));
$('#vwBack').addEventListener('click', async () => {
  if (state.mode === 'saved') { show('home'); return; }
  if (session?.itemId) {
    const i = state.items.findIndex((it) => it.id === session.itemId);
    if (!(await ask('調整した内容を保存せずに戻りますか？', { yes: '戻る', no: 'やめる' }))) return;
    session = null;
    openSaved(Math.max(0, i));
    return;
  }
  if (!(await ask('図鑑に入れずに戻りますか？\n撮った写真とローポリは消えます。', { yes: '消して戻る', no: 'やめる', danger: true }))) return;
  session = null;
  show('home');
});

async function saveDraft() {
  if (!session?.model) return;
  busy('図鑑に入れています…');
  await frame();
  try {
    const m = session.model;
    const prev = session.itemId ? state.items.find((it) => it.id === session.itemId) : null;
    const id = prev?.id || uid();
    const textures = await Promise.all(session.images.map((c) => toBlob(c, 'image/png')));
    const thumb = dataURLToBlob(viewer.snapshotFront(session.front, 360));
    const refThumbBlob = await toBlob(session.refCanvas, 'image/jpeg', 0.85);
    const item = {
      id,
      no: prev?.no ?? nextNo(),
      name: prev?.name ?? '',
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      bg: session.bg,
      params: { ...session.params },
      front: session.front,
      triangles: m.triangles,
      shots: session.used.length,
      model: { positions: m.positions, uvs: m.uvs, groups: m.groups.map((g) => ({ start: g.start, count: g.count, tex: g.tex })) },
      textures, thumb, refThumb: refThumbBlob,
    };
    const shots = [];
    for (const s of session.used) {
      shots.push({ photo: await toBlob(s.photo, 'image/jpeg', 0.86), fw: s.fw, fh: s.fh, fr: s.fr || null, bits: packBits(s.mask), seeds: s.seeds, ori: s.ori, basis: s.basis });
    }
    await db.putItem(item);
    await db.putSource({ id, sensor: session.sensor, shots });
    navigator.storage?.persist?.().catch(() => {});
    session = null;
    await loadItems();
    busy();
    toast(prev ? '上書き保存しました' : `図鑑に入れました（No.${pad(item.no)}）`);
    openSaved(state.items.findIndex((x) => x.id === id));
  } catch (e) {
    console.error(e);
    busy();
    toast(`保存できませんでした（${e?.name || ''} ${e?.message || e}）`, 6000);
  }
}

// ------------------------------------------------------------ saved items

const imageCache = new Map();
function imagesOf(it) {
  const key = `${it.id}:${it.updatedAt}`;
  if (!imageCache.has(key)) imageCache.set(key, Promise.all(it.textures.map((b) => blobToCanvas(b))));
  return imageCache.get(key);
}

let glb = null; // {id, updatedAt, file} prepared ahead so sharing stays inside the tap

async function openSaved(i) {
  if (!state.items.length) { show('home'); return; }
  state.index = Math.max(0, Math.min(state.items.length - 1, i));
  state.mode = 'saved';
  const it = state.items[state.index];
  ensureViewer();
  show('viewer');
  setPanel();
  $('#pill').textContent = `${state.index + 1}/${state.items.length}`;
  $('#refImg').src = urlOf(it.refThumb);
  const date = new Date(it.createdAt).toLocaleDateString('ja-JP');
  $('#savedMeta').textContent = `${date} 採集 ・ ${it.triangles}ポリゴン ・ 写真${it.shots}枚`;
  try {
    const images = await imagesOf(it);
    if (state.items[state.index] !== it || state.mode !== 'saved') return;
    viewer.resize();
    viewer.setModel(it.model, images, { front: it.front });
    viewer.setBackground(it.bg);
    viewer.setPixel(!!it.params?.pixel);
    viewer.setAutoRotate(true);
    glb = null;
    setTimeout(() => prepareGLB(it), 300);
  } catch (e) {
    console.error(e);
    toast('この物を表示できませんでした');
  }
}

async function prepareGLB(it) {
  if (state.items[state.index] !== it || state.mode !== 'saved') return;
  try {
    const blob = await viewer.exportGLB();
    const name = `${titleOf(it).replace(/[\\/:*?"<>|\s]+/g, '_')}.glb`;
    glb = { id: it.id, updatedAt: it.updatedAt, file: new File([blob], name, { type: 'model/gltf-binary' }) };
  } catch (e) { console.warn(e); }
}

async function shareGLB() {
  const it = state.items[state.index];
  if (!glb || glb.id !== it.id || glb.updatedAt !== it.updatedAt) {
    await prepareGLB(it);
    if (!glb) { toast('書き出せませんでした'); return; }
  }
  const file = glb.file;
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: titleOf(it) });
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
    if (e.name === 'NotAllowedError') { toast('準備できました。もう一度押すと共有できます'); return; }
    console.warn(e);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

async function saveItemQuietly(it) {
  it.updatedAt = Date.now();
  await db.putItem(it);
  renderHome();
}

$('#itemPrev').addEventListener('click', () => openSaved(state.index - 1));
$('#itemNext').addEventListener('click', () => openSaved(state.index + 1));
$('#btnBg2').addEventListener('click', async () => {
  const it = state.items[state.index];
  it.bg = nextBackground(it.bg);
  viewer.setBackground(it.bg);
  it.thumb = dataURLToBlob(viewer.snapshotFront(it.front, 360));
  const images = await imagesOf(it);
  await saveItemQuietly(it);
  imageCache.set(`${it.id}:${it.updatedAt}`, Promise.resolve(images));
});
$('#btnRename').addEventListener('click', async () => {
  const it = state.items[state.index];
  const name = await ask('名前をつけます（空にすると番号に戻ります）', { yes: '決定', no: 'やめる', input: it.name || '' });
  if (name == null) return;
  it.name = name.trim().slice(0, 40);
  const images = await imagesOf(it);
  await saveItemQuietly(it);
  imageCache.set(`${it.id}:${it.updatedAt}`, Promise.resolve(images));
  setPanel();
  glb = null;
});
$('#btnDelete').addEventListener('click', async () => {
  const it = state.items[state.index];
  if (!(await ask(`「${titleOf(it)}」を図鑑から消しますか？\n元の写真も消えます。`, { yes: '消す', no: 'やめる', danger: true }))) return;
  await db.removeItem(it.id);
  await loadItems();
  if (state.items.length) openSaved(Math.min(state.index, state.items.length - 1));
  else show('home');
  toast('消しました');
});
$('#btnExport').addEventListener('click', shareGLB);
$('#btnAdjust').addEventListener('click', async () => {
  const it = state.items[state.index];
  busy('元の写真を読み込んでいます…');
  try {
    const src = await db.getSource(it.id);
    if (!src) throw new Error('元の写真が残っていません');
    const s = newSession(src.sensor ? 'camera' : 'photos');
    s.itemId = it.id;
    s.sensor = !!src.sensor;
    s.params = { ...DEFAULTS, ...it.params };
    s.bg = it.bg;
    for (const r of src.shots) {
      const shot = makeShot(await blobToCanvas(r.photo), r.ori, r.fr || null);
      shot.basis = r.basis;
      shot.fw = r.fw;
      shot.fh = r.fh;
      shot.mask = unpackBits(r.bits, r.fw * r.fh);
      shot.maskVer = 1;
      shot.seeds = r.seeds;
      shot.seedsDefault = false;
      shot.status = 'ok';
      s.shots.push(shot);
    }
    session = s;
    state.mode = 'draft';
    setPanel();
    syncControls();
    rebuild(true);
    busy();
  } catch (e) {
    console.error(e);
    busy();
    toast(e.message || '調整を始められませんでした');
  }
});

// ------------------------------------------------------------------ debug

function debugOn() {
  try { return localStorage.getItem('lpz-debug') === '1'; } catch { return false; }
}

function updateDebugUI() {
  const on = debugOn();
  for (const el of document.querySelectorAll('.debug-only')) el.hidden = !on;
  $('#appVersion').textContent = `ver ${window.APP_VERSION || '?'}${on ? '（デバッグ）' : ''}`;
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

function maskToDataURL(mask, w, h) {
  const c = canvasOf(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = mask[i] ? 255 : 0;
    img.data[4 * i] = v; img.data[4 * i + 1] = v; img.data[4 * i + 2] = v; img.data[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

function deviceInfo() {
  return {
    ua: navigator.userAgent,
    dpr: window.devicePixelRatio,
    screen: [screen.width, screen.height],
    viewport: [innerWidth, innerHeight],
    standalone: matchMedia('(display-mode: standalone)').matches,
  };
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');

/** Everything needed to rerun the pipeline elsewhere: photos, cut-outs, sensor readings. */
async function debugFromSession(s) {
  const shots = [];
  for (const sh of s.shots) {
    shots.push({
      id: sh.id,
      photo: await blobToDataURL(await toBlob(sh.photo, 'image/jpeg', 0.92)),
      photoSize: [sh.photo.width, sh.photo.height],
      frame: [sh.fw, sh.fh], fr: sh.fr || null,
      ori: sh.ori, basis: sh.basis, rel: sh.rel,
      seeds: sh.seeds, use: sh.use, status: sh.status, diag: sh.diag || null,
      mask: sh.mask ? maskToDataURL(sh.mask, sh.fw, sh.fh) : null,
    });
  }
  return {
    app: 'lowpoly-zukan', version: window.APP_VERSION, createdAt: new Date().toISOString(), device: deviceInfo(),
    session: { kind: s.kind, sensor: s.sensor, yaw0: s.yaw0, params: s.params, bg: s.bg, camInfo: s.camInfo || null, itemId: s.itemId },
    shots, oriLog: s.oriLog || [],
  };
}

async function debugFromItem(it) {
  const src = await db.getSource(it.id);
  if (!src) throw new Error('元の写真が残っていません');
  const shots = [];
  for (const r of src.shots) {
    shots.push({
      photo: await blobToDataURL(r.photo), frame: [r.fw, r.fh], fr: r.fr || null,
      ori: r.ori, basis: r.basis, seeds: r.seeds, use: true, status: 'ok',
      mask: maskToDataURL(unpackBits(r.bits, r.fw * r.fh), r.fw, r.fh),
    });
  }
  return {
    app: 'lowpoly-zukan', version: window.APP_VERSION, createdAt: new Date().toISOString(), device: deviceInfo(),
    session: { kind: src.sensor ? 'camera' : 'photos', sensor: !!src.sensor, params: it.params, bg: it.bg, item: { no: it.no, name: it.name, triangles: it.triangles, createdAt: it.createdAt } },
    shots, oriLog: [],
  };
}

/** Rebuild a session from exported data, to reproduce a capture on another device. */
async function importDebug(data) {
  if (data?.app !== 'lowpoly-zukan' || !Array.isArray(data.shots)) throw new Error('調整用データではありません');
  const s = newSession(data.session?.kind === 'camera' ? 'camera' : 'photos');
  s.sensor = !!data.session?.sensor;
  s.params = { ...DEFAULTS, ...(data.session?.params || {}) };
  for (const r of data.shots) {
    const shot = makeShot(await blobToCanvas(dataURLToBlob(r.photo)), r.ori || null, r.fr || null);
    if (r.basis) shot.basis = r.basis;
    if (r.frame) { shot.fw = r.frame[0]; shot.fh = r.frame[1]; }
    shot.rel = r.rel ?? null;
    if (r.seeds) { shot.seeds = r.seeds; shot.seedsDefault = false; }
    shot.use = r.use !== false;
    if (r.mask) {
      const mc = await blobToCanvas(dataURLToBlob(r.mask));
      const c = canvasOf(shot.fw, shot.fh), ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(mc, 0, 0, shot.fw, shot.fh);
      const d = ctx.getImageData(0, 0, shot.fw, shot.fh).data, m = new Uint8Array(shot.fw * shot.fh);
      for (let i = 0; i < m.length; i++) m[i] = d[4 * i] > 127 ? 1 : 0;
      shot.mask = m;
      shot.maskVer = 1;
      shot.status = maskArea(m) > 30 ? 'ok' : 'fail';
    }
    s.shots.push(shot);
  }
  session = s;
  openReview();
}

$('#pickDebug').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  busy('調整用データを読み込んでいます…');
  try { await importDebug(JSON.parse(await f.text())); }
  catch (err) { console.error(err); toast(err.message || '読み込めませんでした', 4000); }
  busy();
});

let dbgFile = null; // prepared ahead so the share sheet opens inside a tap

async function shareFile(file) {
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: file.name });
      return true;
    }
  } catch (e) {
    if (e.name === 'AbortError') return true;
    if (e.name === 'NotAllowedError') { toast('準備できました。もう一度押すと共有できます'); return false; }
    console.warn(e);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  return true;
}

async function exportDebug(make, key) {
  if (dbgFile && dbgFile.key === key) {
    if (await shareFile(dbgFile.file)) dbgFile = null;
    return;
  }
  busy('調整用データを作っています…');
  try {
    const data = await make();
    const file = new File([JSON.stringify(data)], `lowpoly-debug-${stamp()}.json`, { type: 'application/json' });
    dbgFile = { key, file };
    busy();
    if (await shareFile(file)) dbgFile = null;
  } catch (e) {
    console.error(e);
    busy();
    toast(`書き出せませんでした（${e?.message || e}）`, 5000);
  }
}

$('#dbgReview').addEventListener('click', () => session && exportDebug(() => debugFromSession(session), `s:${session.shots.length}:${session.shots.map((s) => s.maskVer).join('')}`));
$('#dbgDraft').addEventListener('click', () => session && exportDebug(() => debugFromSession(session), `s:${session.shots.length}:${session.shots.map((s) => s.maskVer).join('')}`));
$('#dbgSaved').addEventListener('click', () => {
  const it = state.items[state.index];
  if (it) exportDebug(() => debugFromItem(it), `i:${it.id}:${it.updatedAt}`);
});

// ------------------------------------------------------------- GIF maker

let gif = null, gifItem = null, gifFile = null, gifURL = '';
const gifOpts = (() => {
  const d = { motion: 'puka', bg: 'clear', size: 360, dots: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem('lpz-gif') || '{}') }; } catch { return d; }
})();
const saveGifOpts = () => { try { localStorage.setItem('lpz-gif', JSON.stringify(gifOpts)); } catch {} };
const BG_HINT = {
  clear: '物だけが切り抜かれた状態。動画やスタンプに重ねられます（ふちはドットのギザギザになります）。',
  green: '緑一色の背景。動画アプリの「クロマキー」で緑を消して重ねられます。',
  color: '図鑑の背景色のまま。',
};

function buildMotionChips() {
  const box = $('#ctlMotion');
  for (const m of MOTIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.v = m.id;
    b.textContent = m.label;
    box.append(b);
  }
}

function syncGifControls() {
  setRadio($('#ctlMotion'), gifOpts.motion);
  setRadio($('#ctlGifBg'), gifOpts.bg);
  setRadio($('#ctlGifSize'), gifOpts.size);
  $('#ctlGifDots').checked = gifOpts.dots;
  $('#motionNote').textContent = motionById(gifOpts.motion).note;
  $('#gifBgHint').textContent = BG_HINT[gifOpts.bg] || '';
}

async function openGif(it, from) {
  state.gifFrom = from;
  gifItem = it;
  show('gif');
  $('#gifTitle').textContent = `GIFアニメ（No.${pad(it.no)}）`;
  if (!gif) {
    gif = new GifMaker($('#gifCanvas'));
    gif.onAngle = showGifAngle;
  }
  gif.yaw = 0;
  gif.elev = 14;
  showGifAngle(0, 14);
  syncGifControls();
  try {
    const images = await imagesOf(it);
    if (state.screen !== 'gif' || gifItem !== it) return;
    gif.setItem(it.model, images, { front: it.front, color: it.bg });
    gif.setMotion(gifOpts.motion);
    gif.setBackground(gifOpts.bg);
    gif.setDots(gifOpts.dots);
    gif.setSize(gifOpts.size);
    gif.start();
  } catch (e) {
    console.error(e);
    toast('GIFの見本を作れませんでした');
  }
}

function showGifAngle(yaw, elev) {
  const deg = Math.round((((yaw * 180) / Math.PI) % 360 + 540) % 360 - 180);
  const h = elev > 45 ? '上から' : elev > 25 ? 'やや上から' : elev < -2 ? '下から' : elev < 8 ? '真横' : 'ななめ上';
  $('#gifAngleOut').textContent = `${h}・${deg >= 0 ? '+' : ''}${deg}°`;
}

function leaveGif() {
  gif?.stop();
  if (state.gifFrom === 'saved' && state.items[state.index]) { show('viewer'); return; }
  show('home');
}

$('#btnGif').addEventListener('click', () => { const it = state.items[state.index]; if (it) openGif(it, 'saved'); });
$('#gifBack').addEventListener('click', leaveGif);
$('#gifAngleUp').addEventListener('click', () => gif?.setAngle(gif.yaw, 55));
$('#gifAngleSide').addEventListener('click', () => gif?.setAngle(gif.yaw, 2));
$('#gifAngleReset').addEventListener('click', () => gif?.setAngle(0, 14));
$('#ctlMotion').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  gifOpts.motion = b.dataset.v;
  saveGifOpts();
  syncGifControls();
  gif?.setMotion(gifOpts.motion);
});
$('#ctlGifBg').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  gifOpts.bg = b.dataset.v;
  saveGifOpts();
  syncGifControls();
  gif?.setBackground(gifOpts.bg);
});
$('#ctlGifSize').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  gifOpts.size = Number(b.dataset.v);
  saveGifOpts();
  syncGifControls();
  gif?.setSize(gifOpts.size);
});
$('#ctlGifDots').addEventListener('change', (e) => {
  gifOpts.dots = e.target.checked;
  saveGifOpts();
  gif?.setDots(gifOpts.dots);
});
$('#gifMake').addEventListener('click', async () => {
  if (!gif?.mesh || !gifItem) return;
  busy('GIFを作っています…');
  await frame();
  try {
    const blob = await gif.encode(gifOpts.size, (i, n) => { $('#busyText').textContent = `GIFを作っています… ${Math.min(99, Math.round((100 * i) / n))}%`; });
    const m = motionById(gifOpts.motion);
    const name = `${titleOf(gifItem)}-${m.label}.gif`.replace(/[\\/:*?"<>|\s]+/g, '_');
    gifFile = new File([blob], name, { type: 'image/gif' });
    if (gifURL) URL.revokeObjectURL(gifURL);
    gifURL = URL.createObjectURL(blob);
    $('#gifOut').src = gifURL;
    const px = gifOpts.dots ? Math.round(gifOpts.size / 3) * 3 : gifOpts.size;
    $('#gifInfo').textContent = `${px}×${px}・48コマ・${(blob.size / 1024 / 1024).toFixed(1)}MB`;
    busy();
    $('#gifDone').hidden = false;
  } catch (e) {
    console.error(e);
    busy();
    toast(`GIFを作れませんでした（${e?.message || e}）`, 5000);
  }
});
$('#gifShare').addEventListener('click', () => { if (gifFile) shareFile(gifFile); });
$('#gifClose').addEventListener('click', () => { $('#gifDone').hidden = true; });

// ------------------------------------------------------- real world (craft)

let craftItem = null, craftPlan = null, craftImages = null, craftTimer = 0, craftPDFFile = null;
const craftOpts = (() => {
  const d = { h: 60, folds: true, labels: true, side: 'all', foldColor: 'auto', labelColor: 'auto' };
  try { return { ...d, ...JSON.parse(localStorage.getItem('lpz-craft') || '{}') }; } catch { return d; }
})();
const saveCraftOpts = () => { try { localStorage.setItem('lpz-craft', JSON.stringify(craftOpts)); } catch {} };
const SIDE_HINT = {
  all: '片面印刷。でき上がりの表面に線と番号が見えます。',
  back: '両面印刷（長い辺でとじる）。表は色だけ、線と番号はうら面に。でき上がりに線が見えません。家庭用プリンターの両面は1〜2mmずれることがあり、折り線は少しずれても形の角で自然に折れます。',
};
const craftPagesFor = (side) => (side === 'back' ? ['front', 'back'] : ['all']);
const craftStyle = () => ({ foldColor: craftOpts.foldColor, labelColor: craftOpts.labelColor });

// Colors for the fold lines and numbers: おまかせ, a few that print well, or any color.
const INK = [['#ffffff', '白'], ['#1a1c2c', '黒'], ['#94b0c2', 'グレー'], ['#b13e53', '赤'], ['#3b5dc9', '青'], ['#ffcd75', '黄']];
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
const light = (hex) => {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.6;
};
function buildInk(group, key) {
  const radio = (v, label, inner) => {
    const b = document.createElement(v === 'pick' ? 'div' : 'button');
    if (v !== 'pick') b.type = 'button';
    b.className = v === 'auto' ? 'sw sw-auto' : 'sw';
    b.setAttribute('role', 'radio');
    b.dataset.v = v;
    b.setAttribute('aria-label', label);
    b.append(inner);
    return b;
  };
  const chip = (color) => { const i = document.createElement('i'); if (color) i.style.background = color; return i; };
  group.append(radio('auto', 'おまかせ', 'おまかせ'));
  for (const [hex, name] of INK) group.append(radio(hex, name, chip(hex)));
  // any color: the real color input lies over the swatch, so a tap opens the picker
  const pick = radio('pick', 'じぶんで選ぶ', chip());
  pick.classList.add('sw-pick');
  const input = document.createElement('input');
  input.type = 'color';
  input.setAttribute('aria-label', `${key === 'foldColor' ? '折り線' : '数字'}の色をじぶんで選ぶ`);
  pick.append(input);
  group.append(pick);
  const set = (v) => { craftOpts[key] = v; saveCraftOpts(); showInk(); scheduleCraftDraw(); };
  group.addEventListener('click', (e) => {
    const b = e.target.closest('[role="radio"]');
    if (!b || b.dataset.v === 'pick') return;
    set(b.dataset.v);
  });
  const chosen = () => { craftOpts[`${key}Pick`] = input.value; set(input.value); };
  input.addEventListener('input', chosen);
  input.addEventListener('change', chosen);
  // a tap brings back the last color picked here (the picker opens as well)
  input.addEventListener('click', () => { if (isHex(craftOpts[`${key}Pick`])) set(craftOpts[`${key}Pick`]); });
}
function showInk() {
  for (const [id, key] of [['#ctlCraftFoldColor', 'foldColor'], ['#ctlCraftLabelColor', 'labelColor']]) {
    const group = $(id), v = craftOpts[key];
    const preset = v === 'auto' || INK.some(([h]) => h === v);
    const pick = group.querySelector('.sw-pick'), mine = craftOpts[`${key}Pick`];
    setRadio(group, preset ? v : 'pick');
    if (isHex(mine)) { pick.querySelector('i').style.background = mine; pick.querySelector('input').value = mine; }
  }
  $('#craftFoldColorField').hidden = !craftOpts.folds;
  $('#craftLabelColorField').hidden = !craftOpts.labels;
  const notes = [];
  if (craftOpts.labels && craftOpts.labelColor !== 'auto') notes.push('色を選んだ数字は、白い下地なしで印刷します（おまかせは白い下地つき）。');
  const pale = [craftOpts.folds && craftOpts.foldColor, craftOpts.labels && craftOpts.labelColor].some((c) => isHex(c) && light(c));
  if (craftOpts.side === 'back' && pale) notes.push('うら面は白い紙なので、明るい色は見えにくくなります。');
  $('#craftColorHint').textContent = notes.join('');
  $('#craftColorHint').hidden = !notes.length;
}
const craftName = (it, ext) => `${titleOf(it)}-${craftOpts.h}mm.${ext}`.replace(/[\\/:*?"<>|\s]+/g, '_');

async function openCraft(it) {
  craftItem = it;
  show('craft');
  $('#craftTitle').textContent = `リアルに作る（No.${pad(it.no)}）`;
  $('#ctlCraftH').value = craftOpts.h;
  rangeFill($('#ctlCraftH'));
  $('#ctlCraftHOut').textContent = `${craftOpts.h}mm`;
  $('#ctlCraftFolds').checked = craftOpts.folds;
  setRadio($('#ctlCraftSide'), craftOpts.side);
  $('#craftSideHint').textContent = SIDE_HINT[craftOpts.side];
  $('#ctlCraftLabels').checked = craftOpts.labels;
  showInk();
  $('#craftPages').replaceChildren();
  craftImages = await imagesOf(it);
  replanCraft();
}

function replanCraft() {
  if (!craftItem || !craftImages) return;
  craftPlan = planCraft(craftItem.model, craftImages, craftOpts.h, { folds: craftOpts.folds, labels: craftOpts.labels, title: `ローポリ図鑑 ${titleOf(craftItem)}` });
  const [w, d, h] = craftPlan.size;
  $('#craftSize').textContent = `でき上がり：幅 ${Math.round(w)} × 奥行き ${Math.round(d)} × 高さ ${Math.round(h)} mm`;
  $('#craftInfo').textContent = `紙：A4 ${craftPlan.pages}枚・パーツ ${craftPlan.pieces}こ（${craftPlan.faces}面）${craftPlan.open ? `／形のすき間 ${craftPlan.open}か所（スライサーが自動で直します）` : ''}`;
  drawCraftPages();
}

// the paper preview only (colors change the drawing, not the net)
function drawCraftPages() {
  if (!craftPlan) return;
  const box = $('#craftPages');
  box.replaceChildren();
  const sides = craftPagesFor(craftOpts.side);
  for (let i = 0; i < craftPlan.pages; i++) {
    for (const side of sides) {
      if (side !== 'all') {
        const cap = document.createElement('p');
        cap.className = 'craft-page-cap';
        cap.textContent = `${i + 1}枚目　${side === 'front' ? 'おもて' : 'うら（左右反転）'}`;
        box.append(cap);
      }
      box.append(craftPlan.draw(i, 72, side, craftStyle()));
    }
  }
}

function scheduleCraft() {
  clearTimeout(craftTimer);
  craftTimer = setTimeout(replanCraft, 250);
}
let craftDrawTimer = 0;
function scheduleCraftDraw() {
  clearTimeout(craftDrawTimer);
  craftDrawTimer = setTimeout(drawCraftPages, 80);
}

$('#btnCraft').addEventListener('click', () => { const it = state.items[state.index]; if (it) openCraft(it); });
$('#craftBack').addEventListener('click', () => { if (state.items[state.index]) show('viewer'); else show('home'); });
$('#ctlCraftH').addEventListener('input', (e) => {
  craftOpts.h = Number(e.target.value);
  rangeFill(e.target);
  $('#ctlCraftHOut').textContent = `${craftOpts.h}mm`;
  saveCraftOpts();
  scheduleCraft();
});
$('#ctlCraftSide').addEventListener('click', (e) => {
  const b = e.target.closest('[role="radio"]');
  if (!b) return;
  craftOpts.side = b.dataset.v;
  setRadio(e.currentTarget, craftOpts.side);
  $('#craftSideHint').textContent = SIDE_HINT[craftOpts.side];
  showInk();
  saveCraftOpts();
  scheduleCraft();
});
$('#ctlCraftFolds').addEventListener('change', (e) => { craftOpts.folds = e.target.checked; saveCraftOpts(); showInk(); scheduleCraft(); });
$('#ctlCraftLabels').addEventListener('change', (e) => { craftOpts.labels = e.target.checked; saveCraftOpts(); showInk(); scheduleCraft(); });
buildInk($('#ctlCraftFoldColor'), 'foldColor');
buildInk($('#ctlCraftLabelColor'), 'labelColor');
$('#craftSTL').addEventListener('click', () => {
  if (!craftItem) return;
  const file = new File([toSTL(craftItem.model, craftOpts.h)], craftName(craftItem, 'stl'), { type: 'model/stl' });
  shareFile(file);
});
$('#craftPDF').addEventListener('click', async () => {
  if (!craftPlan) return;
  busy('紙のPDFを作っています…');
  await frame();
  try {
    const pages = [];
    // double-sided: front, back, front, back… (each sheet's back follows its front)
    for (let i = 0; i < craftPlan.pages; i++) {
      for (const side of craftPagesFor(craftOpts.side)) { pages.push(craftPlan.draw(i, 200, side, craftStyle())); await frame(); }
    }
    const blob = await toPDF(pages);
    craftPDFFile = new File([blob], craftName(craftItem, 'pdf'), { type: 'application/pdf' });
    const how = craftOpts.side === 'back' ? '「両面印刷・長い辺でとじる」「実際のサイズ（100%）」で印刷。' : '印刷は「実際のサイズ（100%）」で。';
    $('#craftDoneInfo').textContent = `A4 ${craftPlan.pages}枚（${pages.length}ページ）・${(blob.size / 1024 / 1024).toFixed(1)}MB。${how}`;
    busy();
    $('#craftDone').hidden = false;
  } catch (e) {
    console.error(e);
    busy();
    toast(`PDFを作れませんでした（${e?.message || e}）`, 5000);
  }
});
$('#craftDoneShare').addEventListener('click', () => { if (craftPDFFile) shareFile(craftPDFFile); });
$('#craftDoneClose').addEventListener('click', () => { $('#craftDone').hidden = true; });

// ------------------------------------------------------------------- start

for (const r of document.querySelectorAll('input[type="range"]')) rangeFill(r);
buildRing();
buildMotionChips();
updateDebugUI();
let verTaps = [];
$('#appVersion').addEventListener('click', () => {
  const now = Date.now();
  verTaps = verTaps.filter((t) => now - t < 3000);
  verTaps.push(now);
  if (verTaps.length >= 5) {
    verTaps = [];
    const on = !debugOn();
    try { localStorage.setItem('lpz-debug', on ? '1' : '0'); } catch {}
    updateDebugUI();
    toast(on ? 'デバッグモードをオンにしました' : 'デバッグモードをオフにしました');
  }
});
await MeshoptSimplifier.ready;
await loadItems();
setHomeView(homeView);
show('home');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // when a new version takes over, show it right away
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && state.screen === 'home') location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('service worker', e));
}

// test hooks (harmless in production)
window.__lpz = {
  get session() { return session; },
  get viewer() { return viewer; },
  camera,
  set session(s) { session = s; },
  state, newSession, makeShot, openReview, rebuild, openDraft, loadItems, openSaved, importDebug,
  get box() { return box; }, get gif() { return gif; }, openGif, setHomeView, openCraft, get craftPlan() { return craftPlan; },
};
