// Box 3D sound effects. Synthesized with WebAudio (works offline, no files), and any of them can be replaced by a
// real recording: drop <name>.mp3 into public/sounds/box/ (names in FILES below) and it is used instead.
let ctx = null, noiseBuf = null, muted = false, master = null, volume = 1, outGain = null;
function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); return ctx; }
// Everything goes through a compressor so layered hits stay loud and punchy without clipping
function bus() {
  if (!master) {
    const c = ac(), comp = c.createDynamicsCompressor(), gain = c.createGain();
    comp.threshold.value = -20; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.2;
    gain.gain.value = 2.2 * volume; // make-up gain after the compressor: loud enough for a hall PA
    comp.connect(gain).connect(c.destination);
    master = comp; outGain = gain;
  }
  return master;
}
function noise() {
  const c = ac();
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; return s;
}
function env(gain, t, a, peak, dur) { gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(peak, t + a); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function noiseHit({ type = 'bandpass', f0 = 1000, f1 = f0, q = 1, peak = 0.3, a = 0.005, dur = 0.2, at = 0 }) {
  if (muted) return;
  const c = ac(), t = c.currentTime + at, s = noise(), f = c.createBiquadFilter(), g = c.createGain();
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, a, peak, dur); s.connect(f).connect(g).connect(bus()); s.start(t); s.stop(t + dur + 0.05);
}
function tone(freq, dur, { type = 'sine', peak = 0.1, at = 0, glide = 0, a = 0.01 } = {}) {
  if (muted) return;
  const c = ac(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
  env(g, t, a, peak, dur); o.connect(g).connect(bus()); o.start(t); o.stop(t + dur + 0.05);
}
// Brass-like note: two detuned saws through a lowpass whose cutoff opens and settles (the "blare")
function brass(freq, dur, { at = 0, peak = 0.12 } = {}) {
  if (muted) return;
  const c = ac(), t = c.currentTime + at, f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'lowpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.06); f.frequency.exponentialRampToValueAtTime(1400, t + Math.min(dur, 0.5));
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.04);
  g.gain.setValueAtTime(peak, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const cents of [-7, 7]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = cents;
    o.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
  f.connect(g).connect(bus());
}

// ---------- Optional recorded files ----------
const FILES = ['drumroll', 'countdown', 'riser', 'rise', 'rip', 'reveal', 'applause', 'whoosh'];
const buffers = {};
let filesRequested = false;
// File names that really exist in public/sounds/box (the server tells us), so no request ends in a 404.
let available = [];
function loadFiles() {
  if (filesRequested) return;
  filesRequested = true;
  const c = ac();
  for (const name of FILES.filter((n) => available.includes(n))) {
    fetch(`${document.querySelector('meta[name="app-base"]')?.getAttribute('content') ?? ''}/sounds/box/${name}.mp3`)
      .then((r) => (r.ok && (r.headers.get('content-type') || '').startsWith('audio') ? r.arrayBuffer() : null))
      .then((ab) => ab && c.decodeAudioData(ab))
      .then((buf) => { if (buf) buffers[name] = buf; })
      .catch(() => {}); // no file → keep the synthesized sound
  }
}
function playFile(name, { loop = false, gain = 1 } = {}) {
  const buf = buffers[name];
  if (!buf) return null;
  if (muted) return { stop() {} };
  const c = ac(), s = c.createBufferSource(), g = c.createGain();
  s.buffer = buf; s.loop = loop; g.gain.value = gain;
  s.connect(g).connect(bus()); s.start();
  return { stop() { const e = c.currentTime; g.gain.setValueAtTime(g.gain.value, e); g.gain.exponentialRampToValueAtTime(0.0001, e + 0.15); s.stop(e + 0.2); } };
}

// Browsers only allow audio after a click/key press on the page, so start/resume on the first one
// (the Live Stage window often gets no other interaction than the operator's first click).
if (typeof window !== 'undefined') {
  const kick = () => { ac().resume?.(); loadFiles(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, kick, { passive: true });
}

export const sfx = {
  unlock() { ac().resume?.(); loadFiles(); },
  isRunning() { return ctx?.state === 'running'; },
  // 0..1 from the event audio settings (master x sfx volume)
  setVolume(v) { volume = Math.max(0, Math.min(1, Number(v) || 0)); if (outGain) outGain.gain.value = 2.2 * volume; },
  toggleMute() { muted = !muted; return muted; },
  setMuted(v) { muted = Boolean(v); },
  /** @param {string[]} names file names without extension, e.g. ['reveal'] */
  setAvailable(names) { available = Array.isArray(names) ? names : []; },
  whoosh() { if (playFile('whoosh')) return; noiseHit({ type: 'bandpass', f0: 300, f1: 2400, q: 0.8, peak: 0.3, a: 0.3, dur: 0.8 }); },
  rattle() { for (let i = 0; i < 9; i++) noiseHit({ type: 'lowpass', f0: 700, q: 2, peak: 0.35, dur: 0.06, at: i * 0.08 }); },
  tick() { noiseHit({ type: 'bandpass', f0: 2600, q: 1.5, peak: 0.3, a: 0.002, dur: 0.04 }); },
  shuffle() { for (let i = 0, at = 0; i < 18; i++, at += 0.11 - i * 0.004) noiseHit({ type: 'bandpass', f0: 2400, q: 1.2, peak: 0.2, a: 0.002, dur: 0.05, at }); }, // accelerating riffle
  tape() { noiseHit({ type: 'bandpass', f0: 900, f1: 2600, q: 3, peak: 0.25, a: 0.05, dur: 0.7 }); }, // packing tape being pulled
  rip() {
    if (playFile('rip')) return;
    noiseHit({ type: 'highpass', f0: 1500, f1: 5000, q: 0.7, peak: 0.5, a: 0.02, dur: 0.45 });
    tone(80, 0.5, { peak: 0.6, glide: 0.5 }); // body hit under the rip
  },
  thud(v = 1) { tone(110, 0.25, { peak: 0.35 * v, glide: 0.5 }); noiseHit({ type: 'lowpass', f0: 400, peak: 0.2 * v, dur: 0.15 }); },
  // Card floating out of the box, festive: cymbal swell + fast sparkle run up a major scale + bell chords + bright brass stabs
  rise() {
    if (playFile('rise')) return;
    noiseHit({ type: 'highpass', f0: 2500, f1: 7000, q: 0.5, peak: 0.22, a: 1.2, dur: 1.5 }); // cymbal swell
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349]; // C major, going up
    scale.forEach((f, i) => {
      tone(f, 0.45, { type: 'triangle', peak: 0.075, at: i * 0.1, a: 0.004 });
      tone(f * 2, 0.3, { type: 'sine', peak: 0.03, at: i * 0.1, a: 0.004 }); // bell overtone
    });
    [[523, 659, 784], [659, 784, 1047]].forEach((chord, k) => chord.forEach((f) => brass(f, 0.35, { at: 0.75 + k * 0.28, peak: 0.07 })));
    [1047, 1319, 1568, 2093].forEach((f) => tone(f, 0.9, { type: 'sine', peak: 0.05, at: 1.25, a: 0.01 })); // ringing chord on top
  },
  // Tension riser under the 3-2-1: noise sweep + climbing saw, getting louder until the box opens
  riser(dur = 3.2) {
    if (playFile('riser')) return;
    noiseHit({ type: 'bandpass', f0: 300, f1: 7000, q: 0.9, peak: 0.4, a: dur * 0.95, dur });
    tone(110, dur, { type: 'sawtooth', peak: 0.12, glide: 8, a: dur * 0.9 });
    tone(55, dur, { type: 'sine', peak: 0.45, glide: 2, a: dur * 0.9 });
  },
  // Countdown hit (level 0 = "3", 2 = "1"): sub kick + timpani + orchestral stab, a step higher each number
  boom(level = 0) {
    if (playFile('countdown')) return;
    const up = 2 ** ((level * 2) / 12);
    tone(150, 0.5, { peak: 1, glide: 0.3, a: 0.003 }); // kick
    tone(98 * up, 0.9, { peak: 0.7, glide: 0.92 }); // timpani
    noiseHit({ type: 'bandpass', f0: 1400, q: 0.8, peak: 0.55, a: 0.002, dur: 0.14 }); // crack
    [65.4, 98, 130.8, 196, 261.6].forEach((f) => brass(f * up, 0.5, { peak: 0.14 })); // stab
    tone(880 * up, 0.25, { type: 'triangle', peak: 0.12, a: 0.003 }); // bright tick so it cuts through on small speakers
  },
  // Snare roll + timpani roll that keep swelling until stop()
  drumroll() {
    const file = playFile('drumroll', { loop: true });
    if (file) return file;
    if (muted) return { stop() {} };
    const c = ac(), t = c.currentTime, out = c.createGain();
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.4, t + 5);
    out.connect(bus());
    const src = noise(), bp = c.createBiquadFilter(), trem = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
    src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.8;
    lfo.frequency.value = 18; depth.gain.value = 0.5; trem.gain.value = 0.5; lfo.connect(depth).connect(trem.gain);
    src.connect(bp).connect(trem).connect(out);
    const timp = c.createOscillator(), tTrem = c.createGain(), tLfo = c.createOscillator(), tDepth = c.createGain(), tGain = c.createGain();
    timp.frequency.value = 73; tLfo.frequency.value = 11; tDepth.gain.value = 0.5; tTrem.gain.value = 0.5; tGain.gain.value = 0.9;
    tLfo.connect(tDepth).connect(tTrem.gain); timp.connect(tTrem).connect(tGain).connect(out);
    const nodes = [src, lfo, timp, tLfo];
    nodes.forEach((n) => n.start(t));
    return { stop() { const e = c.currentTime; out.gain.cancelScheduledValues(e); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), e); out.gain.exponentialRampToValueAtTime(0.0001, e + 0.12); nodes.forEach((n) => n.stop(e + 0.15)); } };
  },
  // Winner: cymbal crash + "ta-ta-ta-taaa" brass fanfare + sparkle chime
  reveal() {
    if (playFile('reveal')) return;
    noiseHit({ type: 'highpass', f0: 5500, f1: 3000, q: 0.5, peak: 0.45, a: 0.004, dur: 2.8 }); // crash
    [540, 810, 1170, 1630].forEach((f) => tone(f, 1.4, { type: 'square', peak: 0.012, glide: 0.98 })); // metallic shimmer
    tone(65, 0.9, { peak: 0.8, glide: 0.5, a: 0.003 }); // big low hit
    const G4 = 392, C4 = 261.6, E4 = 329.6, C5 = 523.3, C3 = 130.8;
    [0, 0.13, 0.26].forEach((at) => brass(G4, 0.1, { at, peak: 0.13 }));
    [C3, C4, E4, G4, C5].forEach((f) => brass(f, 2.0, { at: 0.4, peak: 0.1 }));
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.35, { type: 'triangle', peak: 0.07, at: 0.45 + i * 0.07 }));
  },
  // Crowd: claps built in 7 small batches (not 260 nodes at once — that caused a frame hitch) + cheering swell + whistles
  applause() {
    if (playFile('applause')) return;
    for (let k = 0; k < 7; k++) {
      setTimeout(() => {
        for (let i = 0; i < 37; i++) {
          const off = Math.random() * 0.5, fade = 1 - (k * 0.5 + off) / 3.8;
          noiseHit({ type: 'bandpass', f0: 1200 + Math.random() * 1800, q: 1.2, peak: 0.07 + 0.12 * fade * Math.random(), a: 0.002, dur: 0.05, at: 0.3 + off });
        }
      }, k * 500);
    }
    [700, 1100, 1700].forEach((f, i) => noiseHit({ type: 'bandpass', f0: f, f1: f * 0.8, q: 1.6, peak: 0.12, a: 0.5 + i * 0.1, dur: 3.2, at: 0.2 })); // "yeaah"
    tone(1900, 0.45, { peak: 0.05, glide: 1.4, at: 0.6 }); tone(2100, 0.5, { peak: 0.04, glide: 1.35, at: 1.3 }); // whistles
  },
};
