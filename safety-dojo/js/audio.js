/* 効果音：ファイルを使わず、その場で合成する */
(function (G) {
'use strict';
let ac = null, out = null, on = true, nb = null, srv = null;
const start = () => { if (ac || !on) return; const A = G.AudioContext || G.webkitAudioContext; if (!A) return; try { ac = new A(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } };
const ok = () => ac && on && ac.state === 'running', env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function noise(f, q, v, d, ty, at) { if (!ok()) return; const t = ac.currentTime + (at || 0), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = ty || 'bandpass'; b.frequency.value = f; b.Q.value = q; env(g, t, 0.002, v, d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
function tone(f, v, d, ty, at) { if (!ok()) return; const t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = ty || 'sine'; o.frequency.value = f; env(g, t, 0.004, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); }
G.SND = {
  wake() { start(); if (ac && on && ac.state !== 'running') ac.resume().catch(() => {}); }, sleep(v) { if (ac) (v ? ac.suspend() : on ? ac.resume() : Promise.resolve()).catch(() => {}); },
  set(v) { on = v; if (v) this.wake(); else if (srv) srv.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); }, get on() { return on; },
  tap() { noise(1900, 1.4, 0.2, 0.02); },
  wood(n) { for (let i = 0; i < (n || 1); i++) { tone(880 - i * 120, 0.22, 0.05, 'triangle', i * 0.09); noise(1500, 3, 0.3, 0.03, 'bandpass', i * 0.09); } },     // 木札がかたんと返る
  hit() { noise(150, 1, 0.7, 0.1, 'lowpass'); tone(92, 0.35, 0.16, 'sine'); }, stop() { noise(900, 2, 0.2, 0.04); tone(330, 0.12, 0.1, 'square'); }, air() { noise(4200, 0.5, 0.12, 0.35, 'highpass'); }, relay() { noise(3000, 2, 0.2, 0.014); noise(800, 2, 0.16, 0.025); },
  good() { tone(1046, 0.2, 0.5, 'sine'); tone(1568, 0.12, 0.6, 'sine', 0.02); tone(2093, 0.06, 0.5, 'sine', 0.04); }, bad() { tone(196, 0.16, 0.26, 'triangle'); tone(165, 0.14, 0.34, 'triangle', 0.14); }, step() { tone(660, 0.07, 0.07, 'triangle'); },
  run(v) { if (!ok()) return; if (!srv) { const o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'triangle'; b.type = 'lowpass'; b.frequency.value = 1300; g.gain.value = 0; o.connect(b); b.connect(g); g.connect(out); o.start(); srv = { o, g }; } const t = ac.currentTime; srv.g.gain.setTargetAtTime(Math.min(1, v) * 0.028, t, 0.05); srv.o.frequency.setTargetAtTime(170 + v * 210, t, 0.06); }
};
})(window);
