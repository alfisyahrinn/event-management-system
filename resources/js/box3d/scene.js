// 3D mystery box → plastic winner card reveal (three.js). Adapted from the standalone prototype
// (figcarft/box-3d) into a factory so React can mount/unmount it inside the stage.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { cardboard, tapeTexture, cardFront, cardBack, glowSprite, holoFoil, glintBand, toTexture } from './textures.js';
import danantaraUrl from './logos/danantara-white.png';
import piUrl from './logos/pi-white.png';
import pimUrl from './logos/pim.png';
import { sfx } from './sound.js';

const STYLES = {
  kraft: { tone: 'kraft', tape: 'yellow' }, red: { tone: 'kraft', tape: 'red' }, premium: { tone: 'black', tape: 'gold' },
  blue: { tone: 'blue', tape: 'gold' }, redgold: { tone: 'red', tape: 'gold' },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => { const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};

/**
 * @param {HTMLElement} container  element the canvas is appended to (sized by CSS)
 * @param {{ onCount?: (txt: string) => void, onLanded?: () => void, style?: 'kraft'|'red'|'premium'|'blue'|'redgold', lowPower?: boolean }} opts
 */
export function createBoxScene(container, { onCount = () => {}, onLanded = () => {}, style: initialStyle = 'kraft', lowPower = false } = {}) {
  const size = () => [Math.max(container.clientWidth, 1), Math.max(container.clientHeight, 1)];
  let [vw, vh] = size();

  // ---------- Renderer / scene ----------
  // Performance: MSAA only on 1x screens (hi-DPI is sharp enough), pixel ratio capped at 1.5, cheaper shadows.
  const pixelRatio = lowPower ? 1 : Math.min(devicePixelRatio, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: pixelRatio < 1.25, alpha: true, powerPreference: 'high-performance' }); // transparent: the stage background shows through
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(vw, vh);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  // Wider lens than the prototype: the scene fills the whole stage, so the box must stay smaller
  const camera = new THREE.PerspectiveCamera(46, vw / vh, 0.1, 100);
  const LOOK_UP = 0.55; // aim above the box so it sits lower, leaving the top for the stage heading
  camera.position.set(0, 0.5, 8.5);

  const key = new THREE.SpotLight('#ffe6c4', 120, 30, 0.45, 0.7, 1.6);
  key.position.set(-4, 6, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#8fb8ff', 1.6); rim.position.set(5, 2, -5); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#3a3f55', '#0a0806', 0.35));

  // No bloom post-processing: its passes drop the alpha channel and we need a transparent background.

  // ---------- Materials ----------
  const BOARD_OPTS = { outer: { seed: 3 }, seal: { seed: 5, stamp: 'seal' }, arrows: { seed: 7, stamp: 'arrows' }, flap: { seed: 9 }, inner: { seed: 13, inner: true } };
  const M = Object.fromEntries(Object.keys(BOARD_OPTS).map((k) => [k, new THREE.MeshStandardMaterial({ bumpScale: 2.2, roughness: 0.88, metalness: 0 })]));
  const tapeCanvas = tapeTexture();
  function tapeMat(length, width) {
    const map = toTexture(tapeCanvas, renderer, { repeatX: length / (width * 8) });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: '#ffcf6a', emissiveIntensity: 0 });
  }

  // ---------- Box ----------
  const W = 2.3, D = 1.7, H = 1.55, T = 0.035;
  const box = new THREE.Group(); scene.add(box);
  function panel(w, h, d, faces, pos) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.012), faces);
    m.position.copy(pos); m.castShadow = m.receiveShadow = true; return m;
  }
  const mats = (outIdx, outMat, inIdx) => Array.from({ length: 6 }, (_, i) => (i === outIdx ? outMat : i === inIdx ? M.inner : M.outer));
  box.add(
    panel(W, H, T, mats(4, M.seal, 5), new THREE.Vector3(0, 0, D / 2)),
    panel(W, H, T, mats(5, M.outer, 4), new THREE.Vector3(0, 0, -D / 2)),
    panel(T, H, D, mats(1, M.arrows, 0), new THREE.Vector3(-W / 2, 0, 0)),
    panel(T, H, D, mats(0, M.arrows, 1), new THREE.Vector3(W / 2, 0, 0)),
    panel(W, T, D, mats(3, M.outer, 2), new THREE.Vector3(0, -H / 2, 0)),
  );
  function flap(w, d, hinge, axis, dir, lift) {
    const pivot = new THREE.Group(); pivot.position.copy(hinge);
    const m = axis === 'x' ? panel(w, T, d, mats(2, M.flap, 3), new THREE.Vector3(0, lift, 0))
                           : panel(d, T, w, mats(2, M.flap, 3), new THREE.Vector3(0, lift, 0));
    if (axis === 'x') m.position.z = -dir * d / 2; else m.position.x = -dir * d / 2;
    pivot.add(m); box.add(pivot);
    return { pivot, axis, dir, mesh: m };
  }
  const flaps = {
    front: flap(W, D / 2, new THREE.Vector3(0, H / 2, D / 2), 'x', 1, T),
    back: flap(W, D / 2, new THREE.Vector3(0, H / 2, -D / 2), 'x', -1, T),
    left: flap(D - 0.02, W / 2 * 0.92, new THREE.Vector3(-W / 2, H / 2, 0), 'z', -1, 0),
    right: flap(D - 0.02, W / 2 * 0.92, new THREE.Vector3(W / 2, H / 2, 0), 'z', 1, 0),
  };
  const setFlap = (f, a) => (f.axis === 'x' ? (f.pivot.rotation.x = f.dir * a) : (f.pivot.rotation.z = -f.dir * a));

  const TW = 0.5, TT = 0.006;
  const tapes = [];
  function tape(parent, w, h, d, pos, len) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tapeMat(len, TW)); m.position.copy(pos); m.castShadow = true;
    parent.add(m); tapes.push(m); return m;
  }
  const frontFlapTop = flaps.front.mesh.position.y + T / 2 + TT / 2;
  const topTapes = [
    tape(flaps.front.pivot, W + 0.01, TT, TW / 2, new THREE.Vector3(0, frontFlapTop, -D / 2 + TW / 4), W),
    tape(flaps.back.pivot, W + 0.01, TT, TW / 2, new THREE.Vector3(0, frontFlapTop, D / 2 - TW / 4), W),
  ];
  const setTopTape = (s) => topTapes.forEach((m) => { m.visible = s > 0.001; m.scale.x = Math.max(s, 0.001); m.position.x = -(W / 2) * (1 - s); });
  const bandY = -0.12;
  tape(box, W + 0.02, TW * 0.8, TT, new THREE.Vector3(0, bandY, D / 2 + T / 2 + TT / 2), W);
  tape(box, W + 0.02, TW * 0.8, TT, new THREE.Vector3(0, bandY, -D / 2 - T / 2 - TT / 2), W);
  tape(box, TT, TW * 0.8, D + 0.02, new THREE.Vector3(W / 2 + T / 2 + TT / 2, bandY, 0), D);
  tape(box, TT, TW * 0.8, D + 0.02, new THREE.Vector3(-W / 2 - T / 2 - TT / 2, bandY, 0), D);

  let style = STYLES[initialStyle] ? initialStyle : 'kraft', logoImgs = null, tapeLabel = 'PIM LUCKY DRAW';
  function setStyle(name) {
    if (!STYLES[name]) return;
    style = name; const s = STYLES[name];
    for (const [k, opts] of Object.entries(BOARD_OPTS)) {
      const { color, height } = cardboard({ ...opts, tone: s.tone }), m = M[k];
      m.map?.dispose(); m.bumpMap?.dispose();
      m.map = toTexture(color, renderer); m.bumpMap = toTexture(height, renderer, { srgb: false });
      m.roughness = s.tone === 'kraft' ? 0.88 : 0.62; // coloured boards are coated, a bit shinier than raw kraft m.needsUpdate = true;
    }
    tapeTexture(logoImgs?.[2], tapeCanvas, s.tape, tapeLabel);
    const gold = s.tape === 'gold';
    tapes.forEach((m) => { m.material.map.needsUpdate = true; m.material.metalness = gold ? 0.75 : 0; m.material.roughness = gold ? 0.25 : 0.38; });
  }
  setStyle(style);

  const innerLight = new THREE.PointLight('#ffd27a', 0, 6, 1.5); innerLight.position.set(0, 0.1, 0); box.add(innerLight);
  const glowTex = toTexture(glowSprite(), renderer);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffd780', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glow.position.set(0, H / 2 + 0.2, 0); glow.scale.set(3.4, 3.4, 1); box.add(glow);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.8, 3.2, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shaft.position.y = H / 2 + 1.6; box.add(shaft);

  const SPARKS = 160;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const sparkMat = new THREE.PointsMaterial({ map: glowTex, size: 0.12, color: '#ffe9a8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat); box.add(sparks);
  const sparkState = Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, z: 0, vy: 0, life: 0 }));
  function resetSpark(s) { s.x = (Math.random() - 0.5) * W * 0.8; s.z = (Math.random() - 0.5) * D * 0.8; s.y = H / 2 - 0.2; s.vy = 0.6 + Math.random() * 1.4; s.life = Math.random(); }
  sparkState.forEach(resetSpark);

  // ---------- Plastic card ----------
  const CW = 2.4, CH = CW / 1.586, CT = 0.045, CR = 0.14;
  const shape = new THREE.Shape(); shape.moveTo(0, 0);
  {
    const x = -CW / 2, y = -CH / 2;
    shape.moveTo(x + CR, y); shape.lineTo(x + CW - CR, y); shape.quadraticCurveTo(x + CW, y, x + CW, y + CR);
    shape.lineTo(x + CW, y + CH - CR); shape.quadraticCurveTo(x + CW, y + CH, x + CW - CR, y + CH);
    shape.lineTo(x + CR, y + CH); shape.quadraticCurveTo(x, y + CH, x, y + CH - CR);
    shape.lineTo(x, y + CR); shape.quadraticCurveTo(x, y, x + CR, y);
  }
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: CT, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 16 });
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: '#f3e3a6', metalness: 0.6, roughness: 0.25, clearcoat: 1, iridescence: 0.6 });
  const faceGeo = new THREE.ShapeGeometry(shape, 16);
  { const uv = faceGeo.attributes.uv, p = faceGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + CW / 2) / CW, (p.getY(i) + CH / 2) / CH); }
  const plastic = (tex) => new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04,
    iridescence: 0.2, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 650], specularIntensity: 0.8 });
  function makeCard(frontMat, backMat, shadow = true, body = bodyMat) {
    const g = new THREE.Group(), b = new THREE.Mesh(bodyGeo, body), f = new THREE.Mesh(faceGeo, frontMat), k = new THREE.Mesh(faceGeo, backMat);
    b.position.z = -CT / 2; b.castShadow = shadow;
    f.position.z = CT / 2 + 0.0105; k.position.z = -CT / 2 - 0.0105; k.rotation.y = Math.PI;
    g.add(b, f, k); return g;
  }
  // The winner is only known at play(); until then the front shows placeholder text (card is hidden).
  const WINNER = { name: '', badge: '', dept: '', prize: '', slot: '1' };
  const frontCanvas = cardFront(WINNER), backCanvas = cardBack();
  const frontTex = toTexture(frontCanvas, renderer), backTex = toTexture(backCanvas, renderer), backMat = plastic(backTex);
  const frontMat = plastic(frontTex); // calmer sheen on the front so the winner's name stays readable
  Object.assign(frontMat, { clearcoat: 0.25, iridescence: 0, specularIntensity: 0.3, roughness: 0.5 });
  const card = makeCard(frontMat, backMat); card.visible = false; scene.add(card);
  const holoTex = toTexture(holoFoil(), renderer); holoTex.wrapS = holoTex.wrapT = THREE.RepeatWrapping;
  const glintTex = toTexture(glintBand(), renderer);
  const overlay = (map, opacity, z) => {
    const m = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.z = z; card.add(m); return m;
  };
  overlay(holoTex, 0.07, CT / 2 + 0.012);
  overlay(glintTex, 0.32, CT / 2 + 0.013);

  function setWinner(w) {
    WINNER.name = String(w.name || '').slice(0, 40);
    WINNER.badge = String(w.badge || '').slice(0, 12);
    WINNER.dept = String(w.dept || '').slice(0, 40);
    WINNER.prize = String(w.prize || '').slice(0, 30);
    WINNER.slot = String(w.slot ?? '1').slice(0, 3);
    cardFront(WINNER, logoImgs, frontCanvas); frontTex.needsUpdate = true;
    renderer.initTexture(frontTex); // upload now (story start), not on the reveal frame
  }

  // ---------- Card rain ----------
  const DECK = 32; // was 48 in the prototype; 32 still fills the screen at a third less draw cost
  // Rain cards are small and fast: a plain standard material instead of clearcoat + iridescence (much cheaper x48)
  const deckBodyMat = new THREE.MeshStandardMaterial({ color: '#e9d79a', metalness: 0.5, roughness: 0.35 });
  const deckFaceMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35, metalness: 0.05 });
  const deck = Array.from({ length: DECK }, () => {
    const c = makeCard(deckFaceMat, deckFaceMat, false, deckBodyMat); scene.add(c);
    return { c, v: 0, w: new THREE.Vector3(), phase: 0, mode: 'rain' };
  });
  let rainSpeed = 1;
  // Keep the falling column clear of the box (box half-diagonal ~1.45 + card ~0.55) so no card passes through it
  const CLEAR_R = 2.3; // + ~0.27 sideways flutter while falling
  function spawn(d, anywhere = false) {
    let x, z;
    do { x = rnd(-4.6, 4.6); z = rnd(-2.6, 1.4); } while (x * x + z * z < CLEAR_R * CLEAR_R);
    d.c.position.set(x, anywhere ? rnd(-3, 5.5) : rnd(3.8, 6), z);
    d.c.rotation.set(rnd(0, 6.3), rnd(0, 6.3), rnd(0, 6.3));
    d.c.scale.setScalar(rnd(0.28, 0.4));
    d.v = rnd(0.7, 1.5); d.w.set(rnd(-2, 2), rnd(-2, 2), rnd(-1.5, 1.5)); d.phase = rnd(0, 6.3);
  }
  // Cards start above the top edge (staggered) so they fall in from the top instead of popping up mid-air
  function resetRain() { deck.forEach((d) => { d.mode = 'rain'; d.c.visible = true; spawn(d); d.c.position.y += rnd(0, 7); }); rainSpeed = 1; }
  function updateRain(dt, t) {
    for (const d of deck) {
      if (d.mode !== 'rain') continue;
      const p = d.c.position;
      p.y -= d.v * rainSpeed * dt; p.x += Math.sin(t * 1.3 + d.phase) * 0.35 * dt;
      d.c.rotation.x += d.w.x * dt * rainSpeed; d.c.rotation.y += d.w.y * dt * rainSpeed; d.c.rotation.z += d.w.z * dt;
      if (p.y < -3.8) spawn(d);
    }
  }

  let disposed = false;
  Promise.all([danantaraUrl, piUrl, pimUrl].map((u) => { const i = new Image(); i.crossOrigin = "anonymous"; i.src = u; return i.decode().then(() => i); })).then((logos) => {
    if (disposed) return;
    logoImgs = logos;
    cardFront(WINNER, logos, frontCanvas); cardBack(logos, backCanvas); tapeTexture(logos[2], tapeCanvas, STYLES[style].tape, tapeLabel);
    frontTex.needsUpdate = backTex.needsUpdate = true; tapes.forEach((m) => (m.material.map.needsUpdate = true));
  }).catch(() => {});

  // ---------- Confetti ----------
  const CONF = 260;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.11),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0.4, roughness: 0.4, emissive: '#222' }), CONF);
  confetti.visible = false; scene.add(confetti);
  const confState = Array.from({ length: CONF }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), vr: new THREE.Vector3() }));
  const palette = ['#FFDA55', '#FFE58A', '#ffffff', '#4F93F0', '#7ef9ff', '#ff7ae0', '#34D399'].map((c) => new THREE.Color(c));
  confState.forEach((_, i) => confetti.setColorAt(i, palette[i % palette.length]));
  function burstConfetti() {
    confetti.visible = true;
    for (const s of confState) {
      s.p.set((Math.random() - 0.5) * 0.6, -0.2, 1.2);
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
      s.v.set(Math.cos(a) * sp * 0.8, 4 + Math.random() * 4, Math.sin(a) * sp * 0.4);
      s.vr.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
    }
  }
  const dummy = new THREE.Object3D();
  function updateConfetti(dt) {
    if (!confetti.visible) return;
    confState.forEach((s, i) => {
      s.v.y -= 6 * dt; s.v.multiplyScalar(0.985); s.p.addScaledVector(s.v, dt);
      s.r.x += s.vr.x * dt; s.r.y += s.vr.y * dt; s.r.z += s.vr.z * dt;
      dummy.position.copy(s.p); dummy.rotation.copy(s.r); dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix);
    });
    confetti.instanceMatrix.needsUpdate = true;
  }

  // ---------- Tweens (waits run on the same clock, so clearing `tweens` cancels the whole story) ----------
  const tweens = new Set();
  const tween = (ms, fn, e = ease.inOut) => new Promise((res) => tweens.add({ t: 0, ms, fn, e, res }));
  const wait = (ms) => tween(ms, () => {}, (t) => t);

  const CAM_HOME = { z: 9.6, y: 0.6, lookY: 0, shake: 0, follow: 1 };
  const cam = { ...CAM_HOME };
  const camTo = (ms, to, e = ease.inOut) => { const from = { ...cam }; return tween(ms, (t) => { for (const k in to) cam[k] = lerp(from[k], to[k], t); }, e); };

  // ---------- State machine: ready → playing → revealed ----------
  let state = 'ready', drum = null;
  const POSE = { rx: 0.42, ry: -0.55, y: -0.45 };
  // Final frame on the full-screen stage: bigger card, box raised so its bottom and glow stay on screen
  const REVEAL = { cardY: 0.8, cardScale: 1.2, boxY: -0.95 };
  const FLAP_OPEN = { front: 2.25, back: 2.25, left: 2.0, right: 2.0 };
  function stopAll() { tweens.clear(); drum?.stop(); drum = null; onCount(''); }
  function poseReady() {
    stopAll();
    for (const [k, f] of Object.entries(flaps)) setFlap(f, FLAP_OPEN[k]);
    setTopTape(0);
    box.rotation.set(POSE.rx, POSE.ry, 0); box.position.set(0, POSE.y, 0);
    innerLight.intensity = 8; glow.material.opacity = 0.25; glow.scale.set(3.4, 3.4, 1); shaft.material.opacity = 0; sparkMat.opacity = 0;
    card.visible = false; resetRain();
    confetti.visible = false; Object.assign(cam, CAM_HOME);
    tapes.forEach((m) => (m.material.emissiveIntensity = 0));
    state = 'ready';
  }
  function poseRevealed() {
    stopAll();
    deck.forEach((d) => { d.mode = 'done'; d.c.visible = false; });
    for (const [k, f] of Object.entries(flaps)) setFlap(f, FLAP_OPEN[k]);
    setTopTape(1); tapes.forEach((m) => (m.material.emissiveIntensity = 0));
    box.rotation.set(POSE.rx, POSE.ry, 0); box.position.set(0, REVEAL.boxY, 0);
    innerLight.intensity = 6; glow.material.opacity = 0.12; shaft.material.opacity = 0; sparkMat.opacity = 1;
    card.visible = true; card.position.set(0, REVEAL.cardY, 2.2); card.scale.setScalar(REVEAL.cardScale); card.rotation.set(-0.08, 0, 0);
    Object.assign(cam, { z: 8.5, y: 0.5, lookY: 0, shake: 0, follow: 1 });
    state = 'revealed';
  }

  async function story() {
    camTo(1400, { z: 8.8, follow: 0 });
    sfx.shuffle(); sfx.whoosh();
    await tween(900, (t) => (rainSpeed = lerp(1, 3.2, t)), (t) => t * t);
    box.updateMatrixWorld();
    const inside = new THREE.Vector3(0, -0.05, 0).applyMatrix4(box.matrixWorld);
    const above = inside.clone().add(new THREE.Vector3(0, 2.6, 0));
    const order = deck.slice().sort((a, b) => a.c.position.distanceTo(above) - b.c.position.distanceTo(above));
    const STEP = 45;
    order.forEach((d, i) => wait(i * STEP).then(async () => {
      d.mode = 'funnel';
      const p0 = d.c.position.clone(), r0 = d.c.rotation.clone(), s0 = d.c.scale.x;
      const ctrl = above.clone().add(new THREE.Vector3(rnd(-0.8, 0.8), rnd(-0.3, 0.6), rnd(-0.5, 0.5)));
      if (i % 2 === 0) sfx.tick();
      await tween(650, (t) => {
        const u = 1 - t;
        d.c.position.set(u * u * p0.x + 2 * u * t * ctrl.x + t * t * inside.x, u * u * p0.y + 2 * u * t * ctrl.y + t * t * inside.y, u * u * p0.z + 2 * u * t * ctrl.z + t * t * inside.z);
        d.c.rotation.set(lerp(r0.x, -Math.PI / 2, t), lerp(r0.y, r0.y + Math.PI, t), lerp(r0.z, 0, t)); d.c.scale.setScalar(lerp(s0, 0.24, t));
      }, ease.inOut);
      d.c.visible = false;
    }));
    await wait(DECK * STEP + 750);
    sfx.thud(0.7);
    tween(500, (t) => { innerLight.intensity = lerp(8, 0, t); glow.material.opacity = lerp(0.25, 0, t); }, ease.out);
    tween(550, (t) => setFlap(flaps.left, (1 - t) * FLAP_OPEN.left), ease.inOut);
    await tween(550, (t) => setFlap(flaps.right, (1 - t) * FLAP_OPEN.right), ease.inOut);
    sfx.thud(0.5);
    tween(650, (t) => setFlap(flaps.front, (1 - t) * FLAP_OPEN.front), ease.inOut);
    await wait(120);
    await tween(650, (t) => setFlap(flaps.back, (1 - t) * FLAP_OPEN.back), ease.inOut);
    sfx.thud();
    sfx.tape();
    await tween(700, (t) => setTopTape(t), ease.inOut);
    camTo(450, { z: 8.3 });
    await tween(450, (t) => (box.position.y = lerp(POSE.y, 0.15, t)), ease.out);
    drum = sfx.drumroll();
    sfx.rattle(); wait(700).then(sfx.rattle);
    cam.shake = 0.05;
    await tween(1500, (t) => {
      const k = Math.sin(t * Math.PI);
      box.position.set(Math.sin(t * 31) * 0.08 * k, 0.15 + Math.sin(t * 44) * 0.16 * k, 0);
      box.rotation.set(POSE.rx + Math.sin(t * 38) * 0.12 * k, POSE.ry + Math.sin(t * 23) * 0.1 * k, Math.sin(t * 47) * 0.14 * k);
      cam.shake = 0.05 * k;
    }, (t) => t);
    cam.shake = 0;
    sfx.whoosh();
    await tween(1100, (t) => { box.rotation.set(POSE.rx, POSE.ry + t * Math.PI * 2, Math.sin(t * Math.PI) * 0.25); box.position.set(0, lerp(0.15, -0.35, t), 0); }, ease.inOut);
    box.rotation.y = POSE.ry;
    camTo(4300, { z: 6.9, y: 0.3, lookY: -0.25 });
    // Light leaking out of the sealed box, pulsing and building up towards "1" (no bloom pass, so the halo
    // sprite, glowing tape and escaping sparks carry the effect)
    tween(4300, (t) => {
      const k = 0.5 + 0.5 * Math.sin(t * Math.PI * 9), ramp = 0.35 + 0.65 * t;
      innerLight.intensity = (3 + k * 9) * ramp;
      glow.material.opacity = (0.12 + k * 0.28) * ramp;
      const gs = 3.4 + 2.2 * ramp + k * 0.5; glow.scale.set(gs, gs, 1);
      tapes.forEach((m) => (m.material.emissiveIntensity = (0.1 + k * 0.35) * ramp));
      sparkMat.opacity = 0.7 * ramp;
      box.position.y = -0.35 + Math.sin(t * 90) * 0.008 * t; box.rotation.z = Math.sin(t * 70) * 0.012 * t;
    }, (t) => t);
    await wait(1100);
    sfx.riser(3.2);
    for (const [i, n] of ['3', '2', '1'].entries()) { onCount(n); sfx.boom(i); await wait(1000); }
    onCount(''); drum?.stop(); drum = null; box.rotation.z = 0;
    await openSealed();
  }
  async function openSealed() {
    sfx.rip();
    glow.scale.set(3.4, 3.4, 1);
    tween(400, (t) => tapes.forEach((m) => (m.material.emissiveIntensity = Math.sin(t * Math.PI) * 0.8)), (t) => t);
    await wait(180);
    tween(1600, (t) => { innerLight.intensity = t * 40; glow.material.opacity = t * 0.9; shaft.material.opacity = t * 0.12; sparkMat.opacity = t; }, ease.out);
    sfx.thud();
    tween(1000, (t) => setFlap(flaps.front, t * FLAP_OPEN.front), ease.back);
    await wait(140); sfx.thud();
    await tween(1000, (t) => setFlap(flaps.back, t * FLAP_OPEN.back), ease.back);
    sfx.thud(0.6);
    tween(800, (t) => setFlap(flaps.left, t * FLAP_OPEN.left), ease.back);
    await tween(800, (t) => setFlap(flaps.right, t * FLAP_OPEN.right), ease.back);
    box.updateMatrixWorld();
    const start = new THREE.Vector3(0, 0, 0).applyMatrix4(box.matrixWorld);
    card.visible = true; card.position.copy(start); card.scale.setScalar(0.42); card.rotation.set(0, 0, 0);
    sfx.rise();
    camTo(1500, { z: 8.9, y: 0.6, lookY: 0.15 }, ease.out);
    await tween(1500, (t) => {
      card.position.set(start.x, lerp(start.y, start.y + 2.3, t), start.z);
      card.rotation.y = t * Math.PI * 4; card.scale.setScalar(lerp(0.45, 0.7, t));
      innerLight.intensity = lerp(40, 12, t); glow.material.opacity = lerp(0.9, 0.3, t); shaft.material.opacity = lerp(0.12, 0.03, t);
    }, ease.out);
    sfx.reveal(); sfx.applause(); burstConfetti();
    camTo(1100, { z: 8.5, y: 0.5, lookY: 0, follow: 1 });
    const p1 = card.position.clone(), b0 = box.position.y;
    await tween(1100, (t) => {
      card.position.set(lerp(p1.x, 0, t), lerp(p1.y, REVEAL.cardY, t), lerp(p1.z, 2.2, t));
      card.scale.setScalar(lerp(0.7, REVEAL.cardScale, t)); card.rotation.set(lerp(0, -0.08, t), Math.PI * 4 + Math.sin(t * Math.PI) * 0.4, 0);
      box.position.y = lerp(b0, REVEAL.boxY, t);
      shaft.material.opacity = lerp(0.03, 0, t); glow.material.opacity = lerp(0.3, 0.12, t); innerLight.intensity = lerp(12, 6, t);
    }, ease.inOut);
    poseRevealed();
    onLanded();
  }

  // Cancelling (reset/dispose) clears the tweens, so a half-played story simply never resolves.
  // From 'ready' the falling cards continue straight into the box (no restart); only a shown/played
  // round is reset first.
  function play(winner) {
    if (state !== 'ready') poseReady();
    state = 'playing'; setWinner(winner); sfx.unlock();
    story();
  }

  // ---------- Loop ----------
  const clock = new THREE.Clock();
  // Calm moments (idle rain, card on display) and the small preview render at 30 fps; the story itself at full rate.
  let acc = 1; // render the first frame immediately
  renderer.setAnimationLoop(() => {
    acc += clock.getDelta();
    const calm = lowPower || (state !== 'playing' && tweens.size === 0);
    if (calm && acc < 1 / 30) return;
    // The story must last the same wall-clock time on a slow screen (the stage is settled by a timer on the server
    // side), so a frame may advance it by up to 0.25 s; below 4 fps it would start to lag.
    const dt = Math.min(acc, 0.25), t = clock.elapsedTime;
    acc = 0;
    for (const tw of tweens) { tw.t += dt * 1000; const k = Math.min(1, tw.t / tw.ms); tw.fn(tw.e(k)); if (k >= 1) { tweens.delete(tw); tw.res(); } }
    updateRain(dt, t);
    if (state === 'ready') box.position.y = POSE.y + Math.sin(t * 1.1) * 0.04;
    if (state === 'revealed') { // card floats gently (no pointer on a projector)
      card.position.y = REVEAL.cardY + Math.sin(t * 1.4) * 0.06;
      card.rotation.y = Math.sin(t * 0.6) * 0.12;
    }
    if (sparkMat.opacity > 0) {
      const arr = sparkGeo.attributes.position.array;
      sparkState.forEach((s, i) => {
        s.life += dt * 0.6; s.y += s.vy * dt; s.x *= 1.002;
        if (s.life > 1) resetSpark(s);
        arr[i * 3] = s.x; arr[i * 3 + 1] = s.y; arr[i * 3 + 2] = s.z;
      });
      sparkGeo.attributes.position.needsUpdate = true;
    }
    updateConfetti(dt);
    camera.position.x += (0 - camera.position.x) * 0.04;
    camera.position.y += (cam.y - camera.position.y) * 0.04;
    camera.position.z = cam.z;
    const sh = cam.shake;
    camera.lookAt(sh ? rnd(-sh, sh) : 0, cam.lookY + LOOK_UP + (sh ? rnd(-sh, sh) : 0), 0);
    holoTex.offset.set(card.rotation.y * 0.6 + t * 0.02, card.rotation.x * 0.6);
    const g = (t % 3.5) / 1.1; glintTex.offset.x = g < 1 ? lerp(1.1, -1.1, g) : 2;
    renderer.render(scene, camera);
  });

  const ro = new ResizeObserver(() => {
    [vw, vh] = size();
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    renderer.setSize(vw, vh);
    acc = 1; // setSize clears the canvas: draw again on the very next frame
  });
  ro.observe(container);

  // Warm-up: the winner card and confetti stay hidden until the reveal, so their shaders would otherwise be
  // compiled on that exact frame (the stutter when the card comes out). Compile everything up front instead.
  card.visible = true; confetti.visible = true;
  renderer.compile(scene, camera);
  card.visible = false; confetti.visible = false;

  poseReady();

  return {
    play,
    reset: poseReady,
    setStyle: (name) => { if (state !== 'playing') setStyle(name); },
    setMuted: (m) => sfx.setMuted(m),
    setVolume: (v) => sfx.setVolume(v),
    // Text printed on the packing tape (e.g. the prize title)
    setLabel(text) {
      const next = String(text || 'PIM LUCKY DRAW').toUpperCase().slice(0, 28);
      if (next === tapeLabel) return;
      tapeLabel = next;
      tapeTexture(logoImgs?.[2], tapeCanvas, STYLES[style].tape, tapeLabel);
      tapes.forEach((m) => (m.material.map.needsUpdate = true));
    },
    dispose() {
      disposed = true; stopAll(); ro.disconnect();
      renderer.setAnimationLoop(null);
      pmrem.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
