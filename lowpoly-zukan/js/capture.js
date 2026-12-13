// capture.js — back camera + motion sensor.

export function screenAngle() {
  if (typeof window.orientation === 'number') return window.orientation;
  const a = screen.orientation?.angle ?? 0;
  return a === 270 ? -90 : a;
}

export class Camera {
  constructor(video) {
    this.video = video;
    this.stream = null;
    this.reading = null;
    this.readAt = 0;
    this.motion = 'unknown';
    this.onOrientation = (e) => {
      if (e.alpha == null && e.beta == null) return;
      this.reading = { alpha: e.alpha ?? 0, beta: e.beta ?? 0, gamma: e.gamma ?? 0 };
      this.readAt = performance.now();
    };
  }

  /** Call straight from a tap: iOS only asks for both permissions inside a user gesture. */
  async start() {
    const DOE = window.DeviceOrientationEvent;
    const perm = DOE && typeof DOE.requestPermission === 'function'
      ? DOE.requestPermission().catch(() => 'denied')
      : Promise.resolve(DOE ? 'granted' : 'unsupported');
    const cam = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
      })
      : Promise.reject(new Error('このブラウザではカメラを使えません'));
    const [motion, stream] = await Promise.all([perm, cam]);
    this.motion = motion;
    this.stream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    await this.video.play().catch(() => {});
    // Listen even when the answer is not a clear "granted" (some browsers say "prompt"):
    // without permission simply no events arrive.
    if (motion !== 'denied') window.addEventListener('deviceorientation', this.onOrientation);
  }

  stop() {
    window.removeEventListener('deviceorientation', this.onOrientation);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.reading = null;
  }

  hasSensor() {
    return !!this.reading && performance.now() - this.readAt < 1500;
  }

  orientation() {
    return this.hasSensor() ? { ...this.reading, screen: screenAngle() } : null;
  }

  /**
   * The square in the middle of the current frame (exactly what the square
   * viewfinder shows), at most maxSide pixels wide. `focalRatio` is the focal
   * length in units of the square's side (iPhone main camera: the long side of
   * the frame spans about 67°).
   */
  grab(maxSide = 1024) {
    const v = this.video, vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || !vh) return null;
    const side = Math.min(vw, vh);
    const out = Math.min(maxSide, side);
    const c = document.createElement('canvas');
    c.width = out;
    c.height = out;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(v, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, out, out);
    c.focalRatio = Math.max(side, 0.755 * Math.max(vw, vh)) / side;
    return c;
  }
}
