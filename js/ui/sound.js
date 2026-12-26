// Synthesised room tone: filter hum, a trickle from the outflow, now and then a bubble. Starts only from a click.
import { clamp } from '../core/util.js';

export function createSound(ctx) {
  let ac = null, on = false, master, wet, trickle, hum, bubbleAt = 0, blipAt = 0;
  function noise(seconds, brown) { const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .02 * w) / 1.02; d[i] = brown ? l * 3.4 : w; } const f = 4000; for (let i = 0; i < f; i++) d[i] = d[i] * i / f + d[d.length - f + i] * (1 - i / f); const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = seconds - f / ac.sampleRate; s.start(); return s; }
  const node = (type, props) => { const n = ac[type](); for (const [k, x] of Object.entries(props)) { if (n[k] instanceof AudioParam) n[k].value = x; else n[k] = x; } return n; };
  const chain = (...a) => { a.reduce((p, q) => (p.connect(q), q)); return a[a.length - 1]; };
  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = node('createGain', { gain: 0 }); wet = node('createBiquadFilter', { type: 'lowpass', frequency: 9000, Q: .4 }); chain(wet, master, ac.destination);
    hum = node('createGain', { gain: .5 }); chain(noise(5, true), node('createBiquadFilter', { type: 'lowpass', frequency: 170, Q: .5 }), hum, wet);
    for (const [f, a] of [[50, .030], [100, .016], [150, .005]]) { const o = node('createOscillator', { frequency: f + .13 }); o.start(); chain(o, node('createGain', { gain: a }), hum); }
    trickle = node('createGain', { gain: .05 }); const src = noise(7, false), pan = ac.createStereoPanner ? node('createStereoPanner', { pan: .45 }) : ac.createGain();
    for (const [f, q, a, r] of [[620, 1.4, .5, .23], [1350, 2.2, .32, .37], [2600, 1.8, .13, .61]]) { const amp = node('createGain', { gain: a }), lfo = node('createOscillator', { frequency: r }), depth = node('createGain', { gain: a * .45 }); lfo.start(); lfo.connect(depth); depth.connect(amp.gain); chain(src, node('createBiquadFilter', { type: 'bandpass', frequency: f, Q: q }), amp, trickle); }
    chain(trickle, pan, wet);
  }
  function plink(f0, f1, len, vol, pan) { const t = ac.currentTime + .01, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + len); chain(o, g, ac.createStereoPanner ? node('createStereoPanner', { pan }) : ac.createGain(), wet); o.start(t); o.stop(t + len + .02); }
  return {
    get on() { return on; },
    toggle(v = !on) { try { if (v && !ac) build(); on = v; if (on) ac.resume(); master?.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .5); if (!on && ac) setTimeout(() => { if (!on) ac.suspend(); }, 2500); } catch { on = false; } return on; },
    splash() { if (on) for (let i = 0; i < 3; i++) setTimeout(() => on && plink(500 + Math.random() * 500, 900 + Math.random() * 700, .07, .05, 0), i * 70); },
    knock() { if (on) plink(170, 95, .16, .16, 0); },
    frame(dt, under) {
      if (!on) return; const t = ac.currentTime, day = clamp(ctx.daylight.day), still = ctx.paused ? .35 : 1; wet.frequency.setTargetAtTime(under ? 420 : 9000, t, .3);
      master.gain.setTargetAtTime(.5 * (.45 + .55 * day) * still, t, .8); trickle.gain.setTargetAtTime(.028 + .035 * clamp((ctx.flow ?? 1) / 1.5), t, .6);
      bubbleAt -= dt; blipAt -= dt; if (ctx.paused) return;
      if (blipAt < 0) { blipAt = .06 + Math.random() * Math.random() * 1.1; const f = 700 + Math.random() * 1500; plink(f, f * (1.15 + Math.random() * .4), .03 + Math.random() * .05, .004 + Math.random() * .010, .2 + Math.random() * .5); }
      if (bubbleAt < 0) { bubbleAt = 7 + Math.random() * 22 * (2 - day); const n = 1 + Math.floor(Math.random() * 4), p = Math.random() * 1.4 - .7; for (let i = 0; i < n; i++) setTimeout(() => on && plink(240 + Math.random() * 180, 520 + Math.random() * 420, .09, .035, p), i * (70 + Math.random() * 90)); }
    },
  };
}
