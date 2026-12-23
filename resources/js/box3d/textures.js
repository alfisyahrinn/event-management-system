// Procedural canvas textures: cardboard, holographic tape, plastic winner card.
import * as THREE from 'three';

const FONT = '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function toTexture(c, renderer, { repeatX = 1, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeatX !== 1) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = repeatX; }
  return t;
}
// Seeded random so the cardboard looks the same on every load
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

// ---------- Cardboard ----------
// Returns a colour canvas and a matching height canvas (used as bump map: corrugation + creases).
// Board colours per tone: base rgb (outer/inner), stamp ink, and the dark/light/edge tints used for fibres,
// creases and scuffs (so a blue or red box is not muddied by brown wear marks).
const TONES = {
  kraft: { outer: [184, 138, 86], inner: [150, 112, 70], ink: 'rgba(38,28,20,0.82)', dark: '80,52,25', light: '240,210,160', edge: '50,30,10' },
  black: { outer: [36, 34, 40], inner: [24, 22, 26], ink: 'rgba(222,178,72,0.92)', dark: '80,52,25', light: '240,210,160', edge: '50,30,10' }, // premium, Grand Prize
  blue: { outer: [30, 116, 204], inner: [14, 70, 134], ink: 'rgba(255,214,102,0.92)', dark: '4,28,66', light: '160,205,255', edge: '2,16,40' }, // PIM blue
  red: { outer: [178, 24, 42], inner: [118, 14, 28], ink: 'rgba(255,214,102,0.92)', dark: '70,8,14', light: '255,175,175', edge: '40,4,8' },
};
export function cardboard({ seed = 3, stamp = null, inner = false, tone = 'kraft' } = {}) {
  const S = 1024, r = rng(seed), T = TONES[tone] || TONES.kraft;
  const [c, g] = canvas(S, S), [hc, h] = canvas(S, S);
  const base = inner ? T.inner : T.outer;
  const ink = T.ink;
  const grad = g.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, `rgb(${base[0] + 14},${base[1] + 12},${base[2] + 8})`);
  grad.addColorStop(1, `rgb(${base[0] - 10},${base[1] - 10},${base[2] - 8})`);
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);

  // fine paper fibres
  for (let i = 0; i < 5000; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 4 + r() * 18, dark = r() < 0.5;
    g.strokeStyle = dark ? `rgba(${T.dark},${0.05 + r() * 0.08})` : `rgba(${T.light},${0.04 + r() * 0.07})`;
    g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // corrugation showing through the liner
  for (let x = 0; x < S; x += 9) {
    g.fillStyle = `rgba(${T.dark},0.035)`; g.fillRect(x, 0, 3, S);
    h.fillStyle = 'rgba(255,255,255,0.10)'; h.fillRect(x, 0, 4, S);
  }
  // creases, dents and scuffs
  for (let i = 0; i < 7; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 120 + r() * 420, dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    g.strokeStyle = `rgba(${T.dark},${0.18 + r() * 0.2})`; g.lineWidth = 1.5 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx / 2 + (r() - 0.5) * 60, y + dy / 2 + (r() - 0.5) * 60, x + dx, y + dy); g.stroke();
    g.strokeStyle = `rgba(${T.light},0.18)`; g.lineWidth = 1; g.stroke();
    h.strokeStyle = 'rgba(0,0,0,0.55)'; h.lineWidth = 6; h.beginPath(); h.moveTo(x, y); h.lineTo(x + dx, y + dy); h.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, rad = 20 + r() * 90, rg = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.6;
    rg.addColorStop(0, dark ? `rgba(${T.dark},0.13)` : `rgba(${T.light},0.12)`); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // grain
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
  g.putImageData(img, 0, 0);
  // darker worn edges
  const v = g.createRadialGradient(S / 2, S / 2, S * 0.35, S / 2, S / 2, S * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${T.edge},0.28)`);
  g.fillStyle = v; g.fillRect(0, 0, S, S);

  if (stamp === 'seal') drawSeal(g, S, r, ink);
  if (stamp === 'arrows') drawArrows(g, S, r, ink);
  return { color: c, height: hc };
}

// Rubber-stamp ink: draw, then knock out random specks so it looks printed on rough board
function inkWear(g, x, y, w, hgt, r) {
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`; g.fillRect(x + r() * w, y + r() * hgt, 1 + r() * 3, 1 + r() * 3); }
  g.restore();
}
function drawSeal(g, S, r, ink) {
  const [c, s] = canvas(S, S), cx = S / 2, cy = S / 2 + 40, R = 230;
  s.strokeStyle = s.fillStyle = ink; s.lineWidth = 10;
  s.beginPath(); s.arc(cx, cy, R, 0, Math.PI * 2); s.stroke();
  s.lineWidth = 4; s.beginPath(); s.arc(cx, cy, R - 70, 0, Math.PI * 2); s.stroke();
  s.font = `800 44px ${FONT}`; s.textAlign = 'center'; s.textBaseline = 'middle';
  const text = '★ PIM LUCKY DRAW ★ 2026 ★ PIM LUCKY DRAW ★ 2026 ';
  for (let i = 0; i < text.length; i++) {
    const a = (i / text.length) * Math.PI * 2 - Math.PI / 2;
    s.save(); s.translate(cx + Math.cos(a) * (R - 36), cy + Math.sin(a) * (R - 36)); s.rotate(a + Math.PI / 2); s.fillText(text[i], 0, 0); s.restore();
  }
  s.font = `800 120px ${FONT}`; s.fillText('PIM', cx, cy - 8);
  s.font = `700 30px ${FONT}`; s.fillText('HADIAH UNDIAN', cx, cy + 66);
  inkWear(s, 0, 0, S, S, r);
  g.drawImage(c, 0, 0);
}
function drawArrows(g, S, r, ink) {
  const [c, s] = canvas(S, S);
  s.fillStyle = ink;
  for (const x of [S / 2 - 110, S / 2 + 110]) {
    s.beginPath(); s.moveTo(x, 250); s.lineTo(x + 70, 360); s.lineTo(x + 26, 360); s.lineTo(x + 26, 470); s.lineTo(x - 26, 470); s.lineTo(x - 26, 360); s.lineTo(x - 70, 360); s.closePath(); s.fill();
  }
  s.font = `800 60px ${FONT}`; s.textAlign = 'center'; s.fillText('THIS SIDE UP', S / 2, 570);
  s.font = `700 36px ${FONT}`; s.fillText('HANDLE WITH JOY', S / 2, 630);
  inkWear(s, 0, 0, S, S, r);
  g.drawImage(c, 0, 0);
}

// ---------- PIM tape: edge lines, PIM emblem + "PIM LUCKY DRAW" repeated ----------
// kind: yellow (default), red (ribbon), gold (premium foil). Pass the same canvas again to redraw it in place.
const TAPES = {
  yellow: { bg: ['#FFD93A', '#FFCC14', '#F2BC00'], ink: '#111' },
  red: { bg: ['#E23A4B', '#C8102E', '#9E0B23'], ink: '#FFFFFF' },
  gold: { bg: ['#FBE69A', '#D9A93A', '#A8741A'], ink: '#111' },
};
export function tapeTexture(emblem = null, c = canvas(2048, 256)[0], kind = 'yellow', label = 'PIM LUCKY DRAW') {
  const W = c.width, H = c.height, g = c.getContext('2d'), pal = TAPES[kind] || TAPES.yellow;
  const bg = g.createLinearGradient(0, 0, 0, H);
  pal.bg.forEach((col, i) => bg.addColorStop(i / (pal.bg.length - 1), col));
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const r = rng(11); // slight plastic sheen / wear
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.12})`; g.fillRect(r() * W, r() * H, 40 + r() * 200, 2 + r() * 5); }
  g.fillStyle = pal.ink; // edge lines
  g.fillRect(0, 0, W, 20); g.fillRect(0, H - 20, W, 20);
  g.fillRect(0, 30, W, 5); g.fillRect(0, H - 35, W, 5);
  g.font = `800 92px ${FONT}`; g.textBaseline = 'middle';
  const lw = g.measureText(label).width, logo = 150, unit = logo + 36 + lw + 90;
  for (let x = 30; x < W; x += unit) {
    if (emblem) {
      g.fillStyle = pal.ink; g.beginPath(); g.arc(x + logo / 2, H / 2, logo / 2 + 5, 0, Math.PI * 2); g.fill();
      g.drawImage(emblem, x, H / 2 - logo / 2, logo, logo);
    }
    g.fillStyle = pal.ink; g.fillText(label, x + logo + 36, H / 2 + 4);
  }
  return c;
}

// ---------- Holographic overlays for the plastic card ----------
// Diagonal rainbow foil (tiles); its offset is driven by the card's angle so the colours shift as it tilts
export function holoFoil() {
  const S = 512, [c, g] = canvas(S, S), grad = g.createLinearGradient(0, 0, S, S);
  const hues = [190, 260, 320, 40, 120, 190];
  hues.forEach((hu, i) => grad.addColorStop(i / (hues.length - 1), `hsl(${hu},100%,62%)`));
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'multiply'; // fine diffraction lines
  for (let x = -S; x < S; x += 6) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + S, S); g.stroke(); }
  return c;
}
// A soft diagonal white band on transparent; sliding its offset makes a light glint sweep across the card
export function glintBand() {
  const S = 512, [c, g] = canvas(S, S), grad = g.createLinearGradient(0, S, S, 0);
  grad.addColorStop(0.44, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.9)'); grad.addColorStop(0.56, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  return c;
}

// ---------- Plastic winner card ----------
function roundRect(g, x, y, w, h, rad) { g.beginPath(); g.roundRect(x, y, w, h, rad); }
// Logo row (Danantara, Pupuk Indonesia, PIM) centred on cx, all at height h
function drawLogos(g, logos, cx, y, h, gap) {
  if (!logos) return;
  const ws = logos.map((img) => (img.width / img.height) * h), total = ws.reduce((a, b) => a + b, 0) + gap * (logos.length - 1);
  let x = cx - total / 2;
  logos.forEach((img, i) => { g.drawImage(img, x, y, ws[i], h); x += ws[i] + gap; });
}
// Pass the canvas again (c) with decoded logos to redraw in place
export function cardFront({ name, badge, dept, prize, slot }, logos = null, c = canvas(1600, 1008)[0]) {
  const W = c.width, H = c.height, g = c.getContext('2d');
  const bg = g.createRadialGradient(W * 0.38, H / 2, 40, W * 0.38, H / 2, W * 0.75);
  bg.addColorStop(0, '#2C6FCB'); bg.addColorStop(0.5, '#0A3F86'); bg.addColorStop(1, '#031F44');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // rays
  g.save(); g.translate(W * 0.38, H / 2); g.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(2000, -110); g.lineTo(2000, 110); g.closePath(); g.fill(); }
  g.restore();
  const glow = g.createRadialGradient(W * 0.38, H / 2, 0, W * 0.38, H / 2, 520);
  glow.addColorStop(0, 'rgba(127,184,255,0.18)'); glow.addColorStop(1, 'rgba(127,184,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // gold frame
  g.strokeStyle = '#FFE58A'; g.lineWidth = 14; roundRect(g, 34, 34, W - 68, H - 68, 52); g.stroke();
  g.strokeStyle = 'rgba(255,229,138,0.35)'; g.lineWidth = 3; roundRect(g, 62, 62, W - 124, H - 124, 34); g.stroke();
  // stub separator
  const sx = W * 0.75;
  g.setLineDash([22, 18]); g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(sx, 110); g.lineTo(sx, H - 110); g.stroke(); g.setLineDash([]);

  const mid = sx / 2 + 20;
  drawLogos(g, logos, mid, 86, 96, 50);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#FFDA55'; g.font = `700 36px ${FONT}`; g.letterSpacing = '14px';
  g.fillText(prize.toUpperCase(), mid, 268);
  g.font = `800 46px ${FONT}`; g.fillText('PEMENANG', mid, 340);
  g.letterSpacing = '0px'; g.fillStyle = '#FFFFFF';
  // name: shrink to fit the main area
  let size = 112; g.font = `800 ${size}px ${FONT}`;
  while (g.measureText(name.toUpperCase()).width > sx - 220 && size > 56) { size -= 4; g.font = `800 ${size}px ${FONT}`; }
  g.shadowColor = 'rgba(2,20,50,0.85)'; g.shadowBlur = 22; g.fillText(name.toUpperCase(), mid, 460); g.fillText(name.toUpperCase(), mid, 460); g.shadowBlur = 0;
  g.fillStyle = '#FFDA55'; g.font = `800 64px ${FONT}`; g.fillText(`No. Badge ${badge}`, mid, 560);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `700 30px ${FONT}`; g.letterSpacing = '8px'; g.fillText('UNIT KERJA', mid, 680);
  g.letterSpacing = '0px'; g.fillStyle = '#FFFFFF';
  // department: one line if it fits, otherwise two balanced lines, shrinking until both fit the main area
  const maxW = sx - 190, words = String(dept).split(' ');
  let dSize = 60, lines = [String(dept)];
  for (; dSize >= 30; dSize -= 4) {
    g.font = `700 ${dSize}px ${FONT}`;
    if (g.measureText(dept).width <= maxW) { lines = [String(dept)]; break; }
    let best = null;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
      const w = Math.max(g.measureText(a).width, g.measureText(b).width);
      if (!best || w < best.w) best = { a, b, w };
    }
    if (best && best.w <= maxW) { lines = [best.a, best.b]; break; }
    if (dSize <= 34) lines = best ? [best.a, best.b] : lines;
  }
  g.font = `700 ${dSize}px ${FONT}`;
  lines.forEach((line, i) => g.fillText(line, mid, 750 + i * dSize * 1.2));
  // stub
  const st = sx + (W - sx) / 2;
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `700 34px ${FONT}`; g.letterSpacing = '8px'; g.fillText('SLOT', st, 420);
  g.letterSpacing = '0px'; g.fillStyle = '#FFDA55'; g.font = `800 150px ${FONT}`; g.fillText(`#${slot}`, st, 580);
  return c;
}
export function cardBack(logos = null, c = canvas(1600, 1008)[0]) {
  const W = c.width, H = c.height, g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0C4DA4'); bg.addColorStop(1, '#021B3A');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -100); g.lineTo(1800, 100); g.closePath(); g.fill(); }
  g.restore();
  g.strokeStyle = '#FFE58A'; g.lineWidth = 14; roundRect(g, 34, 34, W - 68, H - 68, 52); g.stroke();
  drawLogos(g, logos, W / 2, 300, 150, 70);
  g.textAlign = 'center'; g.fillStyle = '#FFDA55'; g.font = `800 64px ${FONT}`; g.letterSpacing = '22px';
  g.fillText('LUCKY DRAW 2026', W / 2 + 11, 620);
  g.fillStyle = 'rgba(255,229,138,0.6)'; g.fillRect(W / 2 - 220, 660, 440, 4);
  g.letterSpacing = '0px'; g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `600 30px ${FONT}`;
  g.fillText('PT Pupuk Iskandar Muda', W / 2, H - 110);
  return c;
}

// Soft round sprite for sparkles / glow
export function glowSprite() {
  const [c, g] = canvas(128, 128), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,236,170,0.8)'); rg.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return c;
}
