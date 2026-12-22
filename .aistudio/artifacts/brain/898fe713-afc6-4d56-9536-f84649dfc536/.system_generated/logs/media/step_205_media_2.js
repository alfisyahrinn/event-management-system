'use strict';
/* PIM Lucky Draw — vanilla JS, no dependencies, works offline from file:// */

// ---------- Config (edit categories here) ----------
const CATEGORIES = [
  { id: 'A', name: 'Kategori A', prize: 'Sepeda Listrik', quota: 6 },
  { id: 'B', name: 'Kategori B', prize: 'Smartphone', quota: 4 },
  { id: 'GP', name: 'Grand Prize', prize: 'Umrah / Mobil', quota: 5 },
];
const CALL_SECONDS = 30;   // stage call countdown on the confirmation screen
const SPIN_SPEED = 14;     // cards per second at full speed
const DRAW_SPIN_MS = 4000; // full-speed time before the reel starts slowing down by itself (≈ +5 s to stop)
const LS_KEY = 'pim-lucky-draw-v1';

// ---------- Helpers ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => new Date().toLocaleTimeString('id-ID', { hour12: false });
const mod = (n, m) => ((n % m) + m) % m;
// Unbiased secure random int in [0, n)
function randInt(n) {
  const max = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= max);
  return buf[0] % n;
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- Sample participants (replace via CSV import) ----------
function sampleParticipants() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; // seeded, so badges stay stable
  const first = ['Andi', 'Rina', 'Fajar', 'Dedi', 'Nurul', 'Zainal', 'Siti', 'Muhammad', 'Teuku', 'Cut', 'Rizki', 'Dewi', 'Agus', 'Fitri', 'Hendra', 'Maya', 'Yusuf', 'Intan', 'Rahmat', 'Lia', 'Iqbal', 'Nanda', 'Fauzan', 'Putri', 'Bayu', 'Aulia', 'Irfan', 'Sari', 'Taufik', 'Wulan'];
  const last = ['Saputra', 'Marlina', 'Hidayat', 'Rahmatullah', 'Fadhilah', 'Abidin', 'Aminah', 'Haikal', 'Zulfikar', 'Nurhaliza', 'Pratama', 'Lestari', 'Syahputra', 'Ramadhani', 'Gunawan', 'Safitri', 'Maulana', 'Permata', 'Hakim', 'Anggraini'];
  const depts = ['Teknik Proses', 'Keuangan', 'Produksi Amoniak', 'Produksi Urea', 'Pemeliharaan Mekanik', 'Pemeliharaan Listrik', 'SDM & Umum', 'K3 & Lingkungan', 'Utilitas', 'Pengadaan', 'Pemasaran', 'Teknologi Informasi'];
  const seen = new Set(), out = [];
  while (out.length < 150) {
    const badge = String(10000 + Math.floor(rnd() * 4000));
    if (seen.has(badge)) continue; seen.add(badge);
    out.push({ badge, name: `${first[Math.floor(rnd() * first.length)]} ${last[Math.floor(rnd() * last.length)]}`, dept: depts[Math.floor(rnd() * depts.length)] });
  }
  return out;
}

// ---------- State (persisted so a page refresh never loses winners) ----------
function freshState(participants) {
  return { participants, winners: Object.fromEntries(CATEGORIES.map((c) => [c.id, []])), gugur: Object.fromEntries(CATEGORIES.map((c) => [c.id, []])), log: [] };
}
let S;
try { S = JSON.parse(localStorage.getItem(LS_KEY)); } catch { S = null; }
if (!S || !Array.isArray(S.participants)) S = freshState(sampleParticipants());
for (const c of CATEGORIES) { S.winners[c.id] ||= []; S.gugur[c.id] ||= []; }
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { toast('⚠ Gagal menyimpan ke browser'); } }

const byBadge = () => new Map(S.participants.map((p) => [p.badge, p]));
const cat = (id) => CATEGORIES.find((c) => c.id === id);
function winnerBadges() { return new Set(Object.values(S.winners).flat().map((w) => w.badge)); }
function pool(catId) {
  const won = winnerBadges(), out = new Set(S.gugur[catId].map((g) => g.badge));
  return S.participants.filter((p) => !won.has(p.badge) && !out.has(p.badge));
}
const totalQuota = () => CATEGORIES.reduce((n, c) => n + c.quota, 0);
const totalWon = () => CATEGORIES.reduce((n, c) => n + S.winners[c.id].length, 0);

// ---------- Sound (WebAudio, no files) ----------
const sound = { on: true, ctx: null };
function audio() { if (!sound.ctx) sound.ctx = new (window.AudioContext || window.webkitAudioContext)(); return sound.ctx; }
function tone(freq, dur, type = 'triangle', vol = 0.08, at = 0) {
  if (!sound.on) return;
  const ctx = audio(), t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
// Optional real sound files: drop sounds/tick.mp3 (one wheel click) and/or sounds/win.mp3 next to index.html.
// Missing files are fine — the synthesized sounds below are used instead.
function loadSfx(src) { const s = { el: new Audio(src), ready: false }; s.el.preload = 'auto'; s.el.addEventListener('canplaythrough', () => (s.ready = true), { once: true }); return s; }
const SFX = { tick: loadSfx('sounds/tick.mp3'), win: loadSfx('sounds/win.mp3') };
function playFile(s, vol) { if (!s.ready) return false; const a = s.el.cloneNode(); a.volume = vol; a.play().catch(() => {}); return true; }
// Prize-wheel clicker: one percussive "clack" per card crossing the needle, so it slows down with the reel
function tick() {
  if (!sound.on || playFile(SFX.tick, 0.7)) return;
  const ctx = audio(), t = ctx.currentTime, src = noise(ctx), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 1.5;
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  src.connect(bp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + 0.04);
  tone(1100, 0.02, 'square', 0.03);
}
const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.9 : 0.25, 'triangle', 0.12, i * 0.13));
let noiseBuf = null;
function noise(ctx) { // 1 s of white noise, built once
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; return s;
}
// Cymbal crash + bright "ta-da" chord when the winner lands (or sounds/win.mp3 if provided)
function reveal() {
  if (!sound.on || playFile(SFX.win, 0.9)) return;
  const ctx = audio(), t = ctx.currentTime, src = noise(ctx), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 5000; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
  src.loop = true; src.connect(hp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + 1.9);
  tone(196, 0.25, 'sine', 0.25); // kick
  [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, 0.05 + i * 0.07));
  [523, 659, 784, 1047].forEach((f) => tone(f, 1.4, 'triangle', 0.07, 0.3));
}

// ---------- Ticket markup ----------
const TK_SVG = `<svg viewBox="0 0 380 220" aria-hidden="true"><use href="#tk" class="tk-fill"/><g clip-path="url(#tkclip)"><use href="#rays" class="tk-rays"/><ellipse cx="145" cy="110" rx="140" ry="95" class="tk-glow"/></g><line x1="290" y1="22" x2="290" y2="198" class="tk-tear"/><use href="#tk" class="tk-edge"/></svg><div class="star"></div>`;
function ticketBadge(p, slot, quota) {
  return `${TK_SVG}<div class="tk-main"><div class="tk-label">NO. BADGE</div><div class="tk-badge">${esc(p.badge)}</div><div class="tk-sub">${esc(curCat().prize)}</div></div>
  <div class="tk-stub"><div class="tk-slot-l">SLOT</div><div class="tk-slot">#${slot}</div><div class="tk-sub">dari ${quota}</div></div>`;
}
function ticketFull(p, label, slot, quota) {
  return `<div class="ticket hot">${TK_SVG}<div class="tk-main"><div class="tk-label">${label}</div><div class="tk-name">${esc(p.name)}</div>
  <div class="tk-gold">No. Badge ${esc(p.badge)}</div><div class="tk-dept-l">DEPARTEMEN</div><div class="tk-dept">${esc(p.dept)}</div></div>
  <div class="tk-stub"><div class="tk-slot-l">SLOT</div><div class="tk-slot">#${slot}</div><div class="tk-sub">dari ${quota}</div></div></div>`;
}

// ---------- Views ----------
let view = 'dashboard', currentCat = 'A';
const curCat = () => cat(currentCat);
function go(v) {
  if (reel.mode !== 'idle') return toast('Tunggu undian selesai');
  view = v;
  document.querySelectorAll('.view').forEach((el) => el.classList.toggle('on', el.id === `view-${v}`));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.go === v));
  document.body.classList.toggle('stage-mode', v === 'stage' || v === 'recap');
  $('#nav-pool').textContent = `${S.participants.length} Peserta • ${pool(currentCat).length} Eligible`;
  ({ dashboard: renderDashboard, stage: renderStage, recap: renderRecap, peserta: renderPeserta })[v]();
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

// 01 Dashboard
function nextOpenCat() { return CATEGORIES.find((c) => S.winners[c.id].length < c.quota); }
function renderDashboard() {
  const won = totalWon(), q = totalQuota(), pct = Math.round((won / q) * 100);
  $('#hero-sub').textContent = `${won} dari ${q} hadiah sudah terundi • ${CATEGORIES.length} kategori`;
  $('#hero-fill').style.width = pct + '%'; $('#hero-pct').textContent = pct + '%';
  const open = nextOpenCat();
  $('#hero-cta').hidden = !open;
  $('#hero-cta').onclick = () => open && startCat(open.id);
  $('#cat-grid').innerHTML = CATEGORIES.map((c) => {
    const w = S.winners[c.id], n = w.length, done = n >= c.quota, running = n > 0 && !done, map = byBadge();
    const names = n ? w.map((x, i) => `#${i + 1} ${esc((map.get(x.badge)?.name || x.badge).split(' ')[0])}`).join(' • ') : 'Belum ada pemenang';
    return `<article class="cat ${done ? 'done' : running ? 'running' : ''}">
      <div class="cat-top"><div class="cat-icon">${esc(c.id)}</div>
        <span class="badge ${done ? 'done' : running ? 'run' : 'idle'}">${done ? '✓ Selesai' : running ? '● Berjalan' : 'Belum Mulai'}</span></div>
      <h3>${esc(c.name)}</h3><div class="prize">${esc(c.prize)} • ${c.quota} Pemenang</div>
      <div class="quota"><span>Progres pemenang</span><b>${n}/${c.quota}</b></div>
      <div class="bar"><i style="width:${(n / c.quota) * 100}%"></i></div>
      <div class="names">${names}</div>
      ${done ? `<button class="btn-ghost" data-recap="${c.id}">Lihat Semua Pemenang</button>`
             : `<button class="btn-gold" data-start="${c.id}">${n ? `Lanjutkan Undian #${n + 1} →` : 'Mulai Undian'}</button>`}
    </article>`;
  }).join('');
}
$('#cat-grid').addEventListener('click', (e) => {
  const s = e.target.closest('[data-start]'), r = e.target.closest('[data-recap]');
  if (s) startCat(s.dataset.start);
  if (r) { currentCat = r.dataset.recap; go('recap'); }
});
function startCat(id) { currentCat = id; reel.reset(); go('stage'); }

// 02 Stage
function renderStage() {
  const c = curCat(), n = S.winners[c.id].length, slot = n + 1, map = byBadge();
  if (n >= c.quota) return go('recap');
  $('#stage-eyebrow').textContent = `${c.name} • ${c.prize}`;
  $('#stage-title').textContent = `Siapa Pemenang #${slot}?`;
  $('#slots').innerHTML = Array.from({ length: c.quota }, (_, i) => {
    const w = S.winners[c.id][i];
    if (w) return `<div class="slot ${i === n - 1 ? 'filled' : ''}">#${i + 1} ${esc(map.get(w.badge)?.name || w.badge)} ✓</div>`;
    return i === n ? `<div class="slot now">#${i + 1} Mengundi…</div>` : `<div class="slot empty">#${i + 1}</div>`;
  }).join('');
  $('#btn-undo').hidden = n === 0;
  setSpinBtn();
  reel.load();
}
const HINT_IDLE = 'Klik <b>Mulai Undian</b> atau tekan <kbd>Spasi</kbd> — kartu berhenti otomatis di garis tengah';
function setSpinBtn() {
  const b = $('#btn-spin'), busy = reel.mode !== 'idle', empty = !busy && pool(currentCat).length === 0;
  b.classList.toggle('busy', busy);
  b.disabled = busy || empty;
  b.textContent = empty ? 'Peserta eligible habis' : busy ? 'Mengundi…' : '▶ MULAI UNDIAN';
  $('#stage-hint').innerHTML = busy ? 'Kartu sedang diacak…' : HINT_IDLE;
}
$('#btn-spin').onclick = () => reel.spin();
$('#btn-undo').onclick = () => {
  const list = S.winners[currentCat], last = list[list.length - 1];
  const p = byBadge().get(last?.badge);
  if (!last || !confirm(`Batalkan pemenang #${list.length} (${p?.name || last.badge})? Peserta kembali masuk undian.`)) return;
  list.pop(); S.log.push({ t: now(), type: 'Dibatalkan', cat: currentCat, badge: last.badge, slot: list.length + 1 }); save(); renderStage();
};

// ---------- Reel engine: virtual strip, cards move to the right ----------
const VISIBLE = 9;
const reel = {
  els: [], seq: [], overrides: new Map(), p: 0, v: 0, mode: 'idle', step: 404, cw: 380, lastTick: 0, raf: 0,
  init() {
    const box = $('#reel-cards');
    for (let i = 0; i < VISIBLE; i++) { const el = document.createElement('div'); el.className = 'ticket'; box.append(el); this.els.push(el); }
    addEventListener('resize', () => { this.measure(); this.draw(); });
    this.measure();
  },
  measure() {
    this.cw = Math.round(Math.min(520, Math.max(260, innerWidth * 0.25)));
    this.step = Math.round(this.cw * 1.02 + 40); // room for the enlarged centre card (×1.12) next to ×0.9 neighbours
    document.documentElement.style.setProperty('--cw', this.cw + 'px');
  },
  reset() { this.p = 0; this.v = 0; this.overrides.clear(); this.mode = 'idle'; },
  load() { // new shuffled pool for the current slot; keep position so the strip doesn't jump
    this.seq = shuffle(pool(currentCat)); this.overrides.clear();
    this.els.forEach((el) => { el.dataset.idx = ''; el.classList.remove('win'); });
    this.draw();
  },
  itemAt(idx) { return this.overrides.get(idx) || this.seq[mod(idx, this.seq.length)]; },
  draw() {
    if (!this.seq.length) { this.els.forEach((el) => (el.style.opacity = 0)); return; }
    const c = curCat(), slot = S.winners[c.id].length + 1, base = Math.floor(this.p), speed = Math.abs(this.v);
    this.els.forEach((el, j) => {
      const idx = base - 4 + j, d = idx - this.p, dist = Math.abs(d);
      if (el.dataset.idx !== String(idx)) { el.dataset.idx = idx; el.innerHTML = ticketBadge(this.itemAt(idx), slot, c.quota); }
      const scale = dist <= 1 ? 1.12 - 0.22 * dist : Math.max(0.8, 0.9 - (dist - 1) * 0.05); // centre card stands out
      el.style.transform = `translate3d(${d * this.step - this.cw / 2}px, -50%, 0) scale(${scale})`;
      el.style.opacity = Math.max(0, 1 - Math.min(dist, 3.5) * 0.24);
      el.style.zIndex = 10 - Math.round(dist);
      el.classList.toggle('hot', dist < 0.5);
      el.classList.toggle('side', dist >= 0.5);
      el.style.filter = speed > 5 && dist > 0.5 ? `blur(${Math.min(3, speed / 6).toFixed(1)}px)` : '';
    });
    const centre = Math.round(this.p);
    if (centre !== this.lastTick) { this.lastTick = centre; if (this.mode !== 'idle') tick(); }
  },
  spin() {
    if (this.mode !== 'idle' || !pool(currentCat).length) return;
    audio(); this.mode = 'spin'; this.v = 0; $('#reel').classList.add('spinning'); setSpinBtn();
    this.els.forEach((el) => el.classList.remove('win'));
    let last = performance.now(); const started = last;
    const loop = (t) => {
      if (this.mode !== 'spin') return;
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      this.v = Math.min(SPIN_SPEED, this.v + SPIN_SPEED * dt * 1.6); // ease in
      this.p -= this.v * dt; // p decreasing => cards travel to the right
      this.draw();
      if (t - started > DRAW_SPIN_MS) return this.stop(); // stops by itself; no STOP button
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },
  stop() {
    if (this.mode !== 'spin') return;
    cancelAnimationFrame(this.raf);
    const candidates = pool(currentCat), winner = candidates[randInt(candidates.length)];
    const v0 = Math.max(this.v, 4), distance = Math.max(16, Math.round(v0 * 1.6));
    const p0 = this.p, target = Math.floor(p0) - distance;
    // the winner lands on the needle; neighbours are forced to be other people so nobody appears twice in view
    this.overrides.clear(); this.overrides.set(target, winner);
    const others = candidates.filter((p) => p.badge !== winner.badge);
    for (let k = 1; k <= 5 && others.length; k++) { this.overrides.set(target - k, others[randInt(others.length)]); this.overrides.set(target + k, others[randInt(others.length)]); }
    this.els.forEach((el) => (el.dataset.idx = '')); // refresh contents that now have overrides
    this.mode = 'stopping'; setSpinBtn();
    const dur = (3 * (p0 - target)) / v0 * 1000; // easeOutCubic starts at 3× average speed => seamless with current speed
    const t0 = performance.now();
    const loop = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this.v = (3 * Math.pow(1 - k, 2) * (p0 - target)) / (dur / 1000);
      this.p = p0 - (p0 - target) * e; this.draw();
      if (k < 1) return (this.raf = requestAnimationFrame(loop));
      this.p = target; this.v = 0; this.draw(); this.mode = 'idle';
      $('#reel').classList.remove('spinning');
      this.els.forEach((el) => el.classList.toggle('win', el.dataset.idx === String(target)));
      reveal();
      this.mode = 'reveal'; setSpinBtn(); // keep the button locked until the dialog opens
      setTimeout(() => { this.mode = 'idle'; setSpinBtn(); openConfirm(winner); }, 1100);
    };
    this.raf = requestAnimationFrame(loop);
  },
};

// 03 Confirmation
let cand = null, timerId = 0, noArmed = 0;
function openConfirm(p) {
  cand = p; const c = curCat(), slot = S.winners[c.id].length + 1;
  $('#cand-pill').textContent = `Kandidat Pemenang #${slot} dari ${c.quota} • ${c.name}`;
  $('#cand-ticket').innerHTML = ticketFull(p, 'KANDIDAT PEMENANG', slot, c.quota);
  disarmNo();
  $('#confirm').hidden = false;
  let left = CALL_SECONDS; const tEl = $('#timer');
  const paint = () => { $('#timer-txt').textContent = left > 0 ? `00:${String(left).padStart(2, '0')}` : 'Waktu habis'; tEl.classList.toggle('late', left <= 0); };
  paint(); clearInterval(timerId); timerId = setInterval(() => { left--; paint(); if (left <= 0) clearInterval(timerId); }, 1000);
}
function closeConfirm() { clearInterval(timerId); $('#confirm').hidden = true; cand = null; }
function disarmNo() { clearTimeout(noArmed); noArmed = 0; $('#btn-no').classList.remove('arm'); $('#no-label').textContent = 'Tidak Ada'; }
function confirmYes() {
  if (!cand) return;
  const c = curCat(), list = S.winners[c.id];
  list.push({ badge: cand.badge, time: now() });
  S.log.push({ t: now(), type: 'Menang', cat: c.id, badge: cand.badge, slot: list.length }); save();
  closeConfirm();
  if (list.length >= c.quota) { go('recap'); celebrate(); } else { renderStage(); toast(`✓ Pemenang #${list.length} dikunci`); }
}
function confirmNo() { // two presses required, so a hall full of people isn't disqualified by one mis-click
  if (!cand) return;
  if (!noArmed) {
    $('#btn-no').classList.add('arm'); $('#no-label').textContent = 'Yakin? Klik lagi';
    noArmed = setTimeout(disarmNo, 3000); return;
  }
  const c = curCat();
  S.gugur[c.id].push({ badge: cand.badge, time: now() });
  S.log.push({ t: now(), type: 'Gugur', cat: c.id, badge: cand.badge, slot: S.winners[c.id].length + 1 }); save();
  const name = cand.name; closeConfirm(); renderStage(); toast(`${name} digugurkan — undi ulang`);
}
$('#btn-yes').onclick = confirmYes;
$('#btn-no').onclick = confirmNo;

// 04 Recap
function renderRecap() {
  const c = curCat(), map = byBadge(), list = S.winners[c.id];
  $('#recap-eyebrow').textContent = `${c.name} • ${c.prize} • ${list.length}/${c.quota} selesai`;
  $('#recap-title').textContent = `Selamat kepada ${list.length} Pemenang ${c.name}!`;
  $('#recap-grid').style.gridTemplateColumns = `repeat(${Math.min(3, list.length)}, auto)`;
  $('#recap-grid').innerHTML = list.map((w, i) => {
    const p = map.get(w.badge) || { badge: w.badge, name: '(peserta dihapus)', dept: '-' };
    return ticketFull(p, 'PEMENANG', i + 1, c.quota).replace('class="ticket hot"', `class="ticket hot" style="--i:${i}"`);
  }).join('');
  const next = nextOpenCat();
  $('#btn-next-cat').textContent = next ? `Lanjut ke ${next.name} →` : 'Selesai — ke Dashboard';
  $('#btn-next-cat').onclick = () => (next ? startCat(next.id) : go('dashboard'));
}
$('#btn-export').onclick = () => {
  const map = byBadge(), rows = [['kategori', 'hadiah', 'slot', 'no_badge', 'nama', 'departemen', 'waktu']];
  for (const c of CATEGORIES) S.winners[c.id].forEach((w, i) => { const p = map.get(w.badge) || {}; rows.push([c.name, c.prize, i + 1, w.badge, p.name, p.dept, w.time]); });
  download('pemenang-lucky-draw.csv', rows);
};
function download(name, rows) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// 05 Peserta & Log
let seg = 'peserta';
function renderPeserta() {
  const won = Object.values(S.winners).flat().length, out = Object.values(S.gugur).flat().length;
  const stat = (l, v, col) => `<div class="stat"><span>${l}</span><b style="color:${col}">${v}</b></div>`;
  $('#stats').innerHTML = stat('Total Peserta', S.participants.length, '#fff') + stat(`Eligible (${curCat().name})`, pool(currentCat).length, 'var(--gold)')
    + stat('Sudah Menang', won, 'var(--green-l)') + stat('Gugur / Tidak Hadir', out, 'var(--red-l)');
  renderTable();
}
function renderTable() {
  const q = $('#search').value.trim().toLowerCase(), map = byBadge();
  const hit = (...xs) => !q || xs.some((x) => String(x || '').toLowerCase().includes(q));
  if (seg === 'log') {
    const rows = S.log.slice().reverse().filter((l) => hit(l.badge, map.get(l.badge)?.name, l.type));
    $('#table').innerHTML = `<tr><th>WAKTU</th><th>AKSI</th><th>KATEGORI / SLOT</th><th>NO. BADGE</th><th>NAMA</th></tr>` + (rows.map((l) =>
      `<tr><td>${esc(l.t)}</td><td><span class="st ${l.type === 'Menang' ? 'win' : 'out'}">${esc(l.type)}</span></td><td>${esc(cat(l.cat)?.name || l.cat)} • #${l.slot}</td>
      <td class="badge-no">${esc(l.badge)}</td><td class="name">${esc(map.get(l.badge)?.name || '-')}</td></tr>`).join('') || '<tr><td colspan="5">Belum ada aktivitas</td></tr>');
    return;
  }
  const status = new Map();
  for (const c of CATEGORIES) {
    S.gugur[c.id].forEach((g) => status.set(g.badge, { cls: 'out', label: 'Gugur', info: `${c.name} (tidak hadir)`, t: g.time }));
    S.winners[c.id].forEach((w, i) => status.set(w.badge, { cls: 'win', label: 'Menang', info: `${c.name} • #${i + 1}`, t: w.time }));
  }
  const rows = S.participants.filter((p) => hit(p.badge, p.name, p.dept));
  $('#table').innerHTML = `<tr><th>NO. BADGE</th><th>NAMA</th><th>DEPARTEMEN</th><th>STATUS</th><th>KATEGORI / SLOT</th><th>WAKTU</th></tr>` + rows.map((p) => {
    const s = status.get(p.badge) || { cls: 'ok', label: 'Eligible', info: '—', t: '—' };
    return `<tr><td class="badge-no">${esc(p.badge)}</td><td class="name">${esc(p.name)}</td><td>${esc(p.dept)}</td>
      <td><span class="st ${s.cls}">${s.label}</span></td><td>${esc(s.info)}</td><td>${esc(s.t)}</td></tr>`;
  }).join('');
}
$('#search').addEventListener('input', renderTable);
$('#seg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; seg = b.dataset.seg;
  document.querySelectorAll('#seg button').forEach((x) => x.classList.toggle('on', x === b)); renderTable();
});
$('#btn-reset').onclick = () => {
  if (!confirm('Reset semua hasil undian (pemenang, gugur, log)? Data peserta tetap.')) return;
  S = freshState(S.participants); save(); reel.reset(); toast('Undian direset'); renderPeserta();
};
// CSV import: trust boundary — validate every row, reject the whole file on errors
function parseCSV(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = (lines[0] || '').includes(';') ? ';' : ',';
  const rows = lines.map((l) => l.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"')));
  if (rows.length && !/\d/.test(rows[0][0])) rows.shift(); // header row
  const seen = new Set(), errors = [], out = [];
  rows.forEach((r, i) => {
    const [badge, name, dept = '-'] = r;
    if (!badge || !name) return errors.push(`baris ${i + 1}: no_badge/nama kosong`);
    if (seen.has(badge)) return errors.push(`baris ${i + 1}: no_badge ${badge} duplikat`);
    seen.add(badge); out.push({ badge: badge.slice(0, 30), name: name.slice(0, 80), dept: dept.slice(0, 80) });
  });
  return { out, errors };
}
$('#csv-input').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const { out, errors } = parseCSV(await f.text());
  if (errors.length) return alert(`Import dibatalkan:\n${errors.slice(0, 8).join('\n')}${errors.length > 8 ? `\n…dan ${errors.length - 8} lainnya` : ''}`);
  if (!out.length) return alert('File kosong');
  if (!confirm(`Ganti data dengan ${out.length} peserta dari ${f.name}? Hasil undian juga direset.`)) return;
  S = freshState(out); save(); reel.reset(); toast(`✓ ${out.length} peserta diimpor`); renderPeserta();
};

// ---------- Confetti (canvas, no library) ----------
function celebrate() {
  fanfare();
  const cv = $('#confetti'), ctx = cv.getContext('2d'), dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const colors = ['#FFDA55', '#FFE58A', '#FFFFFF', '#4F93F0', '#2A71CF', '#34D399'];
  const parts = Array.from({ length: 220 }, (_, i) => {
    const fromLeft = i % 2 === 0, a = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.8, sp = 9 + Math.random() * 9;
    return { x: fromLeft ? 0 : innerWidth, y: innerHeight * 0.75, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6, h: 10 + Math.random() * 8, c: colors[i % colors.length] };
  });
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.22; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); ctx.restore();
    }
    if (t - t0 < 5000) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}

// ---------- Global controls ----------
$('#btn-sound').onclick = () => { sound.on = !sound.on; $('#btn-sound').textContent = sound.on ? '🔊' : '🔇'; };
$('#btn-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  const overlay = !$('#confirm').hidden;
  if (overlay && e.key === 'Enter') { e.preventDefault(); confirmYes(); }
  else if (overlay && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); confirmNo(); }
  else if (!overlay && view === 'stage' && e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); $('#btn-spin').click(); }
  else if (!overlay && e.key === 'Escape' && view !== 'dashboard') go('dashboard');
  else if (e.key.toLowerCase() === 'f') $('#btn-full').click();
  else if (e.key.toLowerCase() === 'm') $('#btn-sound').click();
});

// Background sparkles
$('#sparkles').innerHTML = Array.from({ length: 16 }, (_, i) =>
  `<i class="spark" style="left:${(i * 61) % 97}%;top:${(i * 37) % 90}%;--c:${i % 3 ? '#fff' : '#FFDA55'};--d:${2 + (i % 4)}s;--delay:${(i % 5) * 0.6}s;transform:scale(${0.5 + (i % 3) * 0.3})"></i>`).join('');

reel.init();
go('dashboard');
