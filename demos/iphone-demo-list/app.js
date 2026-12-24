const $ = (s, root = document) => root.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const W = 1000, H = 1500, PX = 2, PAPER = '#f3f3f0';
const COLORS = [['#000000', 'чёрный'], ['#ffffff', 'белый'], ['#ff3b1f', 'красный'], ['#1733ff', 'синий'], ['#ffe01a', 'жёлтый'], ['#ff5fa8', 'розовый'], ['#c4f500', 'кислотный'], ['#00875a', 'зелёный']];
const FONTS = [['Oswald', 700], ['Golos Text', 700], ['Old Standard TT', 400], ['Unbounded', 700], ['JetBrains Mono', 500], ['Pangolin', 400]];
const NAMES = { a: 'Ты', b: 'Матвей' };
const canvas = $('#sheet'), ctx = canvas.getContext('2d');

// ---------- Лист: список того, что положили и нарисовали, по порядку ----------
// Позже положенное лежит сверху, как в настоящем коллаже. Записи не меняются, а заменяются, поэтому отмена проста.

const KEY = 'ryadom-list-1';
let ops = [], undo = [];
const state = { who: 'a', tool: 'marker', color: { a: '#ff3b1f', b: '#1733ff' }, solo: null, picked: null };
const uid = () => Math.random().toString(36).slice(2, 10);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ops)); return true; } catch { return false; } };
function commit(next) {
  undo.push(ops); if (undo.length > 60) undo.shift();
  ops = next;
  if (!save()) say('Память телефона заполнена: новое пропадёт, если закрыть страницу.');
  refresh();
}
const replace = (id, patch) => ops.map((o) => (o.id === id ? { ...o, ...patch } : o));

// ---------- Инструменты. След зависит от руки: скорости, наклона, остановки ----------

/** Предсказуемая «случайность»: баллон при перерисовке ложится точно так же. */
const noise = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const puffs = {};
function puff(color) {
  return puffs[color] ??= (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 'ff'], [.35, 'b0'], [.7, '38'], [1, '00']]) r.addColorStop(at, color + a);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  })();
}
const TOOLS = {
  pen: { name: 'Перо', draw(g, o, i) {
    const [ax, ay, bx, by] = [o.p[i * 2 - 2], o.p[i * 2 - 1], o.p[i * 2], o.p[i * 2 + 1]];
    g.strokeStyle = o.color; g.lineCap = 'round';
    g.lineWidth = clamp(9 - Math.hypot(bx - ax, by - ay) * .09, 3, 9); // быстрее рука, тоньше линия
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  } },
  marker: { name: 'Маркер', draw(g, o, i) {
    const [ax, ay, bx, by] = [o.p[i * 2 - 2], o.p[i * 2 - 1], o.p[i * 2], o.p[i * 2 + 1]], n = 13, m = -9;
    g.fillStyle = g.strokeStyle = o.color; g.lineWidth = 5; g.lineJoin = 'round'; // скошенный стержень под 45°
    g.beginPath(); g.moveTo(ax - n, ay - m); g.lineTo(ax + n, ay + m); g.lineTo(bx + n, by + m); g.lineTo(bx - n, by - m); g.closePath(); g.fill(); g.stroke();
  } },
  spray: { name: 'Баллон', draw(g, o, i) {
    const x = o.p[i * 2], y = o.p[i * 2 + 1], px = o.p[i * 2 - 2], py = o.p[i * 2 - 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 14)), dot = puff(o.color);
    for (let s = 1; s <= steps; s++) {
      const cx = px + (x - px) * s / steps, cy = py + (y - py) * s / steps;
      g.globalAlpha = .2; g.drawImage(dot, cx - 44, cy - 44, 88, 88);
      g.globalAlpha = .75; g.fillStyle = o.color;
      for (let k = 0; k < 4; k++) { const a = noise(o.seed, i * 31 + s * 7 + k) * 6.283, r = 30 + noise(o.seed, i * 17 + s * 5 + k) * 46, d = 1 + noise(o.seed, i + k) * 2.6; g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, d, d); }
    }
    g.globalAlpha = 1;
    // Задержался на месте — краска потекла.
    for (const [at, dx, len, wide] of o.drips ?? []) if (at === i) { g.strokeStyle = o.color; g.lineCap = 'round'; g.lineWidth = wide; g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx, y + len); g.stroke(); }
  } },
  scratch: { name: 'Процарапать', draw(g, o, i) {
    const [ax, ay, bx, by] = [o.p[i * 2 - 2], o.p[i * 2 - 1], o.p[i * 2], o.p[i * 2 + 1]];
    g.strokeStyle = PAPER; g.lineCap = 'butt';
    for (let k = 0; k < 5; k++) { // пять зубьев, каждый иногда теряет нажим
      if (noise(o.seed + k, Math.floor(i / 3)) < .16) continue;
      const d = (k - 2) * 7 + noise(o.seed, k) * 4; g.lineWidth = 2 + noise(o.seed, k + 9) * 3;
      g.beginPath(); g.moveTo(ax + d, ay + d * .5); g.lineTo(bx + d, by + d * .5); g.stroke();
    }
  } },
  hand: { name: 'Рука' },
};

// ---------- Вещи: фото, слово, цвет, звук ----------

const images = {}, prints = {};
function image(src) {
  if (!images[src]) { const im = new Image(); images[src] = im; im.src = src; im.decode().then(() => { im.ready = true; paint(); }, () => {}); }
  return images[src];
}
/** Печать в одну краску: тёмное ложится точками, светлое остаётся дырой до бумаги. */
function print(src, color) {
  const im = image(src), key = `${color}|${src}`;
  if (!im.ready) return null;
  return prints[key] ??= (() => {
    const w = 640, h = Math.round(w * im.naturalHeight / im.naturalWidth);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h), p = d.data, hist = new Uint32Array(256), lum = new Uint8Array(w * h);
    for (let i = 0; i < lum.length; i++) { lum[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11; hist[lum[i]]++; }
    const level = (q) => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= q * lum.length) return v; } return 255; };
    const lo = level(.04), hi = level(.93), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < lum.length; i++) {
      const t = (B[(Math.floor(i / w) % 4) * 4 + (i % w) % 4] + .5) / 16, v = Math.max(0, (lum[i] - lo) / (hi - lo || 1));
      p[i * 4] = rgb[0]; p[i * 4 + 1] = rgb[1]; p[i * 4 + 2] = rgb[2]; p[i * 4 + 3] = v ** .62 < t ? 255 : 0;
    }
    g.putImageData(d, 0, 0);
    return c;
  })();
}
const fontOf = (i, size) => `${FONTS[i][1]} ${size}px "${FONTS[i][0]}", sans-serif`;
function drawThing(g, o) {
  g.save(); g.translate(o.x, o.y); g.rotate(o.r || 0);
  const x = -o.w / 2, y = -o.h / 2;
  if (o.t === 'field') { g.fillStyle = o.color; g.fillRect(x, y, o.w, o.h); }
  if (o.t === 'photo') { const im = o.ink ? print(o.src, o.ink) : image(o.src); if (im && (o.ink || im.ready)) g.drawImage(im, x, y, o.w, o.h); }
  if (o.t === 'word') {
    const lines = o.text.split('\n'), size = o.h / lines.length;
    g.fillStyle = o.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = fontOf(o.font, size);
    lines.forEach((l, i) => g.fillText(l, 0, y + size * (i + .54)));
  }
  if (o.t === 'sound') {
    const p = sound.peaks ?? Array(64).fill(.06), s = o.w / p.length;
    g.fillStyle = o.color; p.forEach((v, i) => g.fillRect(x + i * s, -Math.max(2, v * o.h / 2), s * .62, Math.max(4, v * o.h)));
  }
  g.restore();
}

// ---------- Отрисовка. weight — «длина» записи на шкале времени ----------

const isStroke = (o) => o.t === 'stroke';
const steps = (o) => (isStroke(o) ? o.p.length / 2 : 1);
const weight = (o) => (isStroke(o) ? Math.max(6, o.p.length / 2) : 14);
const total = () => ops.reduce((s, o) => s + weight(o), 0);
const shown = (o) => !o.gone && (!state.solo || o.by === state.solo);
function drawOp(g, o, from = 0, to = 1) {
  if (!shown(o)) return;
  if (!isStroke(o)) { if (to > 0) drawThing(g, o); return; }
  const n = steps(o), a = Math.max(1, Math.floor(from * n)), b = Math.floor(to * n);
  for (let i = a; i < b; i++) TOOLS[o.tool].draw(g, o, i);
}
let limit = Infinity; // докуда отмотан лист
function paint() {
  ctx.setTransform(PX, 0, 0, PX, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  let at = 0;
  for (const o of ops) {
    if (at >= limit) break;
    drawOp(ctx, o, 0, Math.min(1, (limit - at) / weight(o)));
    at += weight(o);
  }
  const p = limit === Infinity && ops.find((o) => o.id === state.picked);
  if (p && !p.gone) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r || 0); ctx.lineWidth = 3 / view.k;
    for (const [c, d] of [['#000', []], ['#fff', [10 / view.k, 10 / view.k]]]) { ctx.strokeStyle = c; ctx.setLineDash(d); ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); }
    ctx.restore();
  }
}
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } };
function refresh() {
  $('#undo').disabled = !undo.length;
  if (limit === Infinity) $('#scrub').value = 1000;
  paint(); placeListen(); drawTray();
}

// ---------- Вид: весь лист виден сразу, двумя пальцами можно подойти ближе ----------

const board = $('#board'), view = { k: .4, x: 0, y: 0, fit: .4 };
function look() { canvas.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; placeListen(); }
function hold() {
  const { clientWidth: w, clientHeight: h } = board;
  view.k = clamp(view.k, view.fit, view.fit * 5);
  const keep = (v, size, room) => (size <= room ? (room - size) / 2 : clamp(v, room - size, 0));
  view.x = keep(view.x, W * view.k, w); view.y = keep(view.y, H * view.k, h);
}
new ResizeObserver(() => { const close = view.k <= view.fit * 1.01; view.fit = Math.min(board.clientWidth / W, board.clientHeight / H); if (close) view.k = view.fit; hold(); look(); }).observe(board);
const world = (e) => { const b = board.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / view.k, (e.clientY - b.top - view.y) / view.k]; };
function zoom(cx, cy, k) { const b = board.getBoundingClientRect(), x = cx - b.left, y = cy - b.top, n = clamp(k, view.fit, view.fit * 5); view.x = x - (x - view.x) * n / view.k; view.y = y - (y - view.y) * n / view.k; view.k = n; hold(); look(); }
board.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.clientX, e.clientY, view.k * Math.exp(-e.deltaY * .002)); }, { passive: false });

// ---------- Пальцы ----------

const fingers = new Map();
let act = null, dripTimer = 0;
function hit(x, y) {
  return ops.findLast((o) => {
    if (isStroke(o) || !shown(o)) return false;
    const c = Math.cos(-(o.r || 0)), s = Math.sin(-(o.r || 0)), dx = x - o.x, dy = y - o.y, pad = 12 / view.k;
    return Math.abs(dx * c - dy * s) < o.w / 2 + pad && Math.abs(dx * s + dy * c) < o.h / 2 + pad;
  });
}
const pairOf = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, r: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
function live(o) { return { t: 'stroke', id: uid(), by: state.who, tool: state.tool, color: state.color[state.who], seed: Math.floor(Math.random() * 999) + 1, p: o }; }

board.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#listen') || e.button) return;
  stopReplay(); if (limit !== Infinity) { limit = Infinity; refresh(); }
  note.hidden = true;
  board.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e);
  const [x, y] = world(e);
  if (fingers.size === 2) {
    // Второй палец: это не рисование. Начатый штрих убираем.
    clearInterval(dripTimer);
    const thing = act?.kind === 'thing' ? ops.find((o) => o.id === act.id) : null;
    if (act?.kind === 'draw') paint();
    act = thing ? { ...act, kind: 'twist', from: pairOf(), was: thing } : { kind: 'view', from: pairOf(), was: { ...view } };
    return;
  }
  if (fingers.size > 2) return;
  if (state.tool === 'hand') {
    const o = hit(x, y); state.picked = o?.id ?? null;
    act = o ? { kind: 'thing', id: o.id, x, y, was: o, before: ops } : { kind: 'view1', x: e.clientX, y: e.clientY, was: { ...view } };
    refresh(); return;
  }
  const stroke = live([Math.round(x), Math.round(y), Math.round(x) + 1, Math.round(y)]);
  act = { kind: 'draw', stroke, still: 0 };
  const drawn = () => { ctx.setTransform(PX, 0, 0, PX, 0, 0); TOOLS[stroke.tool].draw(ctx, stroke, stroke.p.length / 2 - 1); };
  act.add = (nx, ny) => { stroke.p.push(Math.round(nx), Math.round(ny)); drawn(); };
  drawn();
  if (state.tool === 'spray') dripTimer = setInterval(() => {
    const n = stroke.p.length, [lx, ly] = [stroke.p[n - 2], stroke.p[n - 1]];
    if (act.still++ > 7 && (stroke.drips?.length ?? 0) < 14) { const i = n / 2; (stroke.drips ??= []).push([i, (noise(stroke.seed, i) - .5) * 44, 40 + act.still * 9 * noise(stroke.seed, i + 3), 3 + noise(stroke.seed, i + 5) * 5]); }
    act.add(lx, ly);
  }, 60);
});
board.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId) || !act) return;
  fingers.set(e.pointerId, e);
  if (act.kind === 'draw') {
    const list = e.getCoalescedEvents?.() ?? []; act.still = 0;
    for (const m of list.length ? list : [e]) { const [x, y] = world(m), p = act.stroke.p, n = p.length; if (Math.hypot(x - p[n - 2], y - p[n - 1]) > 3) act.add(x, y); }
  } else if (act.kind === 'view1') { view.x = act.was.x + e.clientX - act.x; view.y = act.was.y + e.clientY - act.y; hold(); look(); }
  else if (act.kind === 'thing') { const [x, y] = world(e); ops = replace(act.id, { x: Math.round(act.was.x + x - act.x), y: Math.round(act.was.y + y - act.y) }); later(); placeListen(); }
  else if (fingers.size === 2) {
    const p = pairOf(), f = act.from;
    if (act.kind === 'view') { Object.assign(view, act.was); zoom(f.x, f.y, act.was.k * p.d / f.d); view.x += p.x - f.x; view.y += p.y - f.y; hold(); look(); }
    else { const k = clamp(p.d / f.d, 40 / Math.min(act.was.w, act.was.h), 8), w = act.was; ops = replace(act.id, { w: w.w * k, h: w.h * k, r: (w.r || 0) + p.r - f.r, x: w.x + (p.x - f.x) / view.k, y: w.y + (p.y - f.y) / view.k }); later(); placeListen(); }
  }
});
function lift(e) {
  if (!fingers.delete(e.pointerId) || !act) return;
  clearInterval(dripTimer);
  const a = act;
  if (a.kind === 'draw') { act = null; if (e.type === 'pointercancel') paint(); else commit([...ops, a.stroke]); return; }
  if (fingers.size) { act = { kind: 'none', before: a.before, id: a.id }; return; }
  act = null;
  if (a.before && a.before !== ops) { const next = ops; ops = a.before; commit(next); }
}
board.addEventListener('pointerup', lift); board.addEventListener('pointercancel', lift);

// ---------- Звук: след поверх волны меняет, как она звучит ----------

const sound = {
  peaks: null, load: null, ctx: null, nodes: null,
  file() {
    this.load ??= (async () => {
      const r = await fetch('snd/beat.wav'); if (!r.ok) throw new Error('beat');
      const dry = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await r.arrayBuffer()), n = dry.length;
      const off = new OfflineAudioContext(1, n * 2, 24000), src = off.createBufferSource(), low = off.createBiquadFilter(), out = off.createGain();
      src.buffer = dry; src.loop = true; low.type = 'lowpass'; low.frequency.value = 280; low.Q.value = 1.2; out.gain.value = 1.7;
      src.connect(low).connect(out).connect(off.destination); src.start();
      const far = new AudioBuffer({ length: n, sampleRate: 24000 }); far.copyToChannel((await off.startRendering()).getChannelData(0).slice(n), 0);
      const c = dry.getChannelData(0), s = n / 64, rms = Array.from({ length: 64 }, (_, i) => { let m = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j++) m += c[j] ** 2; return Math.sqrt(m / s); }), top = Math.max(...rms);
      this.peaks = rms.map((v) => (v / top) ** 1.4);
      return { dry, far };
    })();
    this.load.catch(() => { this.load = null; });
    return this.load;
  },
  /** Что лежит поверх каждого из 64 кусков: 0 чисто, 1 закрашено (глухо), 2 процарапано (дыра). */
  cover() {
    const at = ops.findIndex((o) => o.t === 'sound' && !o.gone), o = ops[at], map = Array(64).fill(0);
    if (!o) return map;
    const c = Math.cos(-(o.r || 0)), s = Math.sin(-(o.r || 0));
    for (const k of ops.slice(at + 1)) if (isStroke(k) && shown(k)) for (let i = 0; i < k.p.length; i += 2) {
      const dx = k.p[i] - o.x, dy = k.p[i + 1] - o.y, x = dx * c - dy * s, y = dx * s + dy * c;
      if (Math.abs(x) < o.w / 2 && Math.abs(y) < o.h / 2) map[Math.floor((x / o.w + .5) * 64)] = k.tool === 'scratch' ? 2 : 1;
    }
    return map;
  },
  async play() {
    this.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); // прямо в касании, иначе айфон промолчит
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* старый iOS */ }
    const awake = this.ctx.resume(), buf = await this.file(); await awake;
    this.stop();
    const t = this.ctx.currentTime + .03, n = { t, len: buf.dry.duration };
    for (const k of ['dry', 'far']) { const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf[k]; src.loop = true; g.gain.value = 0; src.connect(g).connect(this.ctx.destination); src.start(t); n[k] = { src, g }; }
    this.nodes = n;
  },
  stop() { if (this.nodes) for (const k of ['dry', 'far']) this.nodes[k].src.stop(); this.nodes = null; },
};
const listen = $('#listen');
function showPlay(on) { listen.setAttribute('aria-label', on ? 'Остановить звук' : 'Слушать'); listen.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${on ? 'M7 7h10v10H7z' : 'M8 5l11 7-11 7z'}"/></svg>`; }
showPlay(false);
function placeListen() {
  const o = ops.find((q) => q.t === 'sound' && shown(q)); listen.hidden = !o || limit !== Infinity;
  if (!o) { sound.stop(); return; }
  listen.style.left = `${clamp(view.x + (o.x - o.w / 2) * view.k - 50, 0, board.clientWidth - 44)}px`; listen.style.top = `${clamp(view.y + o.y * view.k - 22, 0, board.clientHeight - 44)}px`;
}
listen.onclick = async () => {
  if (sound.nodes) { sound.stop(); return; }
  listen.disabled = true;
  try {
    await sound.play();
    const mine = sound.nodes; showPlay(true);
    if (!sound.cover().some(Boolean)) say('Закрась кусок волны, и он зазвучит глухо. Процарапай, и он пропадёт.');
    const frame = () => {
      if (sound.nodes !== mine) { showPlay(false); if (limit === Infinity) paint(); return; }
      const now = sound.ctx.currentTime, at = Math.max(0, now - mine.t) % mine.len / mine.len, c = sound.cover()[Math.floor(at * 64)];
      mine.dry.g.gain.setTargetAtTime(c === 0 ? 1 : 0, now, .008); mine.far.g.gain.setTargetAtTime(c === 1 ? 1 : 0, now, .008);
      const o = ops.find((q) => q.t === 'sound' && !q.gone);
      if (o && act?.kind !== 'draw' && limit === Infinity) { paint(); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.r || 0); ctx.fillStyle = '#fff'; ctx.fillRect(-o.w / 2 + at * o.w - 4, -o.h / 2 - 8, 8, o.h + 16); ctx.restore(); }
      requestAnimationFrame(frame);
    };
    frame();
  } catch { say('Звук не загрузился. Нажми ещё раз.'); }
  listen.disabled = false;
};

// ---------- Как это было ----------

let replay = 0;
const stopReplay = () => { cancelAnimationFrame(replay); replay = 0; };
function play(from, ms, done) {
  stopReplay();
  const end = total(), t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms); limit = from + (end - from) * k; $('#scrub').value = 1000 * limit / end; paint();
    if (k < 1) replay = requestAnimationFrame(step); else { limit = Infinity; replay = 0; refresh(); done?.(); }
  };
  replay = requestAnimationFrame(step);
}
$('#scrub').oninput = (e) => { stopReplay(); const v = Number(e.target.value); limit = v >= 1000 ? Infinity : total() * v / 1000; later(); placeListen(); };
$('#scrub').onchange = () => { if (limit !== Infinity) play(limit, clamp((total() - limit) * 9, 400, 6000)); };

// ---------- Низ экрана ----------

const note = $('#note'); let noteTimer;
function say(text, ms = 5200) { note.textContent = text; note.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.hidden = true; }, ms); }

const toolBox = $('#tools');
toolBox.innerHTML = Object.entries(TOOLS).map(([k, t]) => `<button data-tool="${k}"><canvas width="180" height="90" aria-hidden="true"></canvas>${t.name === 'Процарапать' ? 'Царапать' : t.name}</button>`).join('');
/** Каждая кнопка показывает настоящий след своего инструмента. */
function drawTools() {
  for (const b of toolBox.children) {
    const k = b.dataset.tool, on = k === state.tool, g = $('canvas', b).getContext('2d'); b.setAttribute('aria-pressed', on);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 180, 90);
    const color = state.color[state.who], seen = (on && color === '#ffffff') ? '#9a9a9a' : (!on && color === '#000000') ? '#9a9a9a' : color;
    if (k === 'hand') { g.strokeStyle = on ? '#000' : '#fff'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const [x, y, u, v] of [[1, 0, 14, 12], [-1, 0, 14, 12], [0, 1, 12, 12], [0, -1, 12, 12]]) { const ex = 90 + x * 34, ey = 45 + y * 34; g.moveTo(90, 45); g.lineTo(ex, ey); g.moveTo(ex - x * u - y * v, ey - y * u - x * v); g.lineTo(ex, ey); g.lineTo(ex - x * u + y * v, ey - y * u + x * v); } g.stroke(); continue; }
    const p = []; for (let i = 0; i < 26; i++) p.push(22 + i * 5.4, 46 + Math.sin(i / 3.1) * 19);
    if (k === 'scratch') { g.fillStyle = seen; g.fillRect(14, 12, 152, 66); }
    const o = { tool: k, color: seen, seed: 7, p }; if (k === 'spray') { g.scale(.62, .62); g.translate(55, 26); }
    for (let i = 1; i < p.length / 2; i++) TOOLS[k].draw(g, o, i);
  }
  $('#who').style.setProperty('--pen', state.color[state.who]);
  board.classList.toggle('hand', state.tool === 'hand');
}
toolBox.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; state.tool = b.dataset.tool; if (state.tool !== 'hand') state.picked = null; else if (!state.picked) say('Возьми вещь пальцем. Двумя можно повернуть и увеличить.'); drawTools(); refresh(); };

function drawTray() {
  const o = ops.find((q) => q.id === state.picked && !q.gone), now = o ? o.ink ?? (o.t === 'photo' ? null : o.color) : state.color[state.who];
  $('#tray').innerHTML = (o ? `<button class="word" data-do="drop">Убрать</button><button data-do="less" aria-label="Меньше">−</button><button data-do="big" aria-label="Больше">+</button><button data-do="turn" aria-label="Повернуть">↻</button><button class="word" data-do="top">Наверх</button>${o.t === 'photo' && o.ink ? '<button class="word" data-do="color">Как снято</button>' : ''}` : '')
    + COLORS.map(([c, n]) => `<button data-c="${c}" aria-label="${n}" aria-pressed="${c === now}" style="background:${c};--on:${['#000000', '#1733ff', '#00875a'].includes(c) ? '#fff' : '#000'}"></button>`).join('');
}
$('#tray').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const o = ops.find((q) => q.id === state.picked), d = b.dataset;
  if (d.c && !o) { state.color[state.who] = d.c; if (['hand', 'scratch'].includes(state.tool)) state.tool = 'marker'; drawTools(); drawTray(); }
  else if (d.c) commit(replace(o.id, o.t === 'photo' ? { ink: d.c } : { color: d.c }));
  else if (d.do === 'drop') { state.picked = null; commit(replace(o.id, { gone: true })); }
  else if (d.do === 'big' || d.do === 'less') { const k = d.do === 'big' ? 1.2 : 1 / 1.2; commit(replace(o.id, { w: o.w * k, h: o.h * k })); }
  else if (d.do === 'turn') commit(replace(o.id, { r: (o.r || 0) + Math.PI / 12 }));
  else if (d.do === 'top') commit([...ops.filter((q) => q !== o), o]);
  else if (d.do === 'color') commit(replace(o.id, { ink: null }));
};
$('#who').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return; state.who = b.dataset.who;
  for (const q of $('#who').children) q.setAttribute('aria-pressed', q === b);
  if (state.who === 'b') say('Передай телефон Матвею. В приложении он рисует со своего.');
  drawTools(); drawTray();
};
$('#undo').onclick = () => { stopReplay(); limit = Infinity; ops = undo.pop() ?? ops; state.picked = null; save(); refresh(); };

// ---------- Положить ----------

const panel = $('#panel'); let opener = null;
function openPanel(html, from) { opener = from; panel.innerHTML = `<div class="box">${html}</div>`; panel.hidden = false; }
function closePanel() { panel.hidden = true; panel.innerHTML = ''; opener?.focus(); }
panel.addEventListener('pointerdown', (e) => { if (e.target === panel) closePanel(); });
panel.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closePanel(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) closePanel(); });
/** Кладёт в середину того места, на которое сейчас смотрят, и сразу даёт в руку. */
function lay(o) {
  const x = (board.clientWidth / 2 - view.x) / view.k, y = (board.clientHeight / 2 - view.y) / view.k;
  const thing = { id: uid(), by: state.who, x: Math.round(x), y: Math.round(y), r: 0, ...o };
  state.tool = 'hand'; state.picked = thing.id; stopReplay(); limit = Infinity;
  closePanel(); drawTools(); commit([...ops, thing]);
}
function wordSize(text, font) {
  const lines = text.split('\n'), size = 200; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = fontOf(font, size);
  const wide = Math.max(...lines.map((l) => ctx.measureText(l).width), 20); ctx.restore();
  const k = Math.min(1.6, 860 / wide); return { w: wide * k, h: lines.length * size * k };
}
let font = 0;
$('#put').onclick = (e) => {
  openPanel(`<div class="bar"><button data-close>Назад</button></div>
    <textarea id="words" maxlength="160" placeholder="Слово" aria-label="Слово или фраза" style="font-family:'${FONTS[font][0]}'"></textarea>
    <div class="fonts" role="group" aria-label="Шрифт">${FONTS.map(([f, w], i) => `<button data-f="${i}" aria-label="${f}" aria-pressed="${i === font}" style="font-family:'${f}';font-weight:${w}">Яж</button>`).join('')}</div>
    <button class="black" id="lay-word" disabled>Положить слово</button>
    <div class="two"><label class="line"><input id="photo" type="file" accept="image/*">Фото</label><button class="line" id="lay-field">Кусок цвета</button></div>`, e.currentTarget);
  const words = $('#words'), go = $('#lay-word');
  words.oninput = () => { go.disabled = !words.value.trim(); };
  $('.fonts').onclick = (q) => { const b = q.target.closest('button'); if (!b) return; font = Number(b.dataset.f); words.style.fontFamily = `'${FONTS[font][0]}'`; for (const n of b.parentNode.children) n.setAttribute('aria-pressed', n === b); };
  go.onclick = async () => { const text = words.value.trim(); await document.fonts.load(fontOf(font, 40), text).catch(() => {}); lay({ t: 'word', text, font, color: state.color[state.who], ...wordSize(text, font) }); };
  $('#lay-field').onclick = () => lay({ t: 'field', color: state.color[state.who], w: 420, h: 420 });
  $('#photo').onchange = async (q) => {
    const file = q.target.files[0]; if (!file) return;
    const url = URL.createObjectURL(file), im = new Image();
    try {
      im.src = url; await im.decode();
      const k = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight)), c = Object.assign(document.createElement('canvas'), { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const s = 640 / Math.max(c.width, c.height);
      lay({ t: 'photo', src: c.toDataURL('image/jpeg', .74), ink: null, w: c.width * s, h: c.height * s });
      say('Нажми на цвет внизу, и фото напечатается одной краской.');
    } catch { closePanel(); say('Это фото не открылось. Попробуй другое.'); } finally { URL.revokeObjectURL(url); }
  };
  words.focus();
};
$('#more').onclick = (e) => {
  openPanel(`<div class="bar"><button data-close>Назад</button></div><div class="list">
    ${[[null, 'Видно обоих'], ['a', 'Только твоё'], ['b', 'Только Матвея']].map(([v, n]) => `<button data-solo="${v ?? ''}">${n}${state.solo === v ? ' ✓' : ''}</button>`).join('')}
    <button id="fresh">Новый чистый лист</button><button id="sample">Вернуть лист-пример</button>
    <small>Это демо. Лист хранится только на этом телефоне, а следы Матвея в примере условные.</small></div>`, e.currentTarget);
  panel.querySelectorAll('[data-solo]').forEach((b) => { b.onclick = () => { state.solo = b.dataset.solo || null; closePanel(); refresh(); if (state.solo) say(`Сейчас видно только ${state.solo === 'a' ? 'твоё' : 'то, что сделал Матвей'}.`); }; });
  $('#fresh').onclick = () => { state.picked = state.solo = null; closePanel(); commit([]); say('Чисто. Вернуть прежний лист можно стрелкой отмены.'); };
  $('#sample').onclick = () => { state.picked = state.solo = null; closePanel(); commit(sample()); visit(); };
  $('[data-close]', panel).focus();
};

// ---------- Лист-пример. Собака в лесу и бит настоящие, рука Матвея условная ----------

function sample() {
  const path = (n, f) => { const p = []; for (let i = 0; i <= n; i++) { const [x, y] = f(i / n, i); p.push(Math.round(x), Math.round(y)); } return p; };
  const lines = (...pts) => path((pts.length - 1) * 9, (t) => { const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), u = t * (pts.length - 1) - k, e = u * u * (3 - 2 * u); return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * e, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * e]; });
  const thing = (by, t, x, y, w, h, o) => ({ id: uid(), by, t, x, y, w, h, r: 0, ...o });
  const mark = (tool, color, p, o) => ({ id: uid(), by: 'b', t: 'stroke', tool, color, seed: p.length, p, ...o });
  const word = (by, text, font, x, y, h, color, r) => { const s = wordSize(text, font); return thing(by, 'word', x, y, s.w * h / s.h, h, { text, font, color, r }); };
  return [
    thing('a', 'field', 300, 430, 640, 900, { color: '#ffe01a' }),
    thing('a', 'photo', 520, 640, 800, 1066, { src: 'img/dog.jpg', ink: '#000000' }),
    word('a', 'КУДА', 0, 500, 190, 400, '#ff3b1f', -.03),
    thing('a', 'field', 640, 1325, 760, 350, { color: '#ff5fa8' }),
    thing('a', 'sound', 690, 1290, 560, 200, { color: '#000000' }),
    mark('marker', '#1733ff', path(96, (t) => { const a = t * 13.2 - 1.9, k = 1 + t * .1; return [540 + Math.cos(a) * 172 * k + Math.sin(t * 9) * 10, 830 + Math.sin(a) * 226 * k]; })),
    mark('marker', '#1733ff', lines([742, 760], [812, 690], [900, 668])),
    mark('marker', '#1733ff', lines([846, 618], [908, 664], [858, 730])),
    word('b', 'на пары', 5, 730, 512, 150, '#1733ff', -.08),
    mark('pen', '#ffffff', lines([452, 640], [446, 548], [496, 606], [532, 520], [574, 602], [628, 540], [622, 640], [452, 642])),
    mark('spray', '#c4f500', path(44, (t) => [122 + Math.sin(t * 12.566) * (30 + t * 42), 1150 + Math.cos(t * 12.566) * (28 + t * 40)]), { drips: [[14, 6, 170, 7], [30, -10, 120, 5], [38, 4, 230, 6]] }),
    mark('marker', '#000000', path(5, (t) => [84 + t * 2, 1112 + t * 34])), mark('marker', '#000000', path(5, (t) => [152 + t * 2, 1106 + t * 34])),
    mark('marker', '#000000', path(20, (t) => [62 + t * 122, 1180 + Math.sin(t * 3.14) * 44])),
    mark('pen', '#000000', path(60, (t, i) => [672 + t * 150, 1290 + (i % 2 ? 1 : -1) * (80 + Math.sin(i) * 20)])),
    mark('scratch', PAPER, path(26, (t) => [868 + Math.sin(t * 11) * 26, 1195 + t * 190])),
  ];
}
/** Пока тебя не было: рука друга появляется при тебе. */
function visit() {
  const first = ops.findIndex((o) => o.by === 'b'); if (first < 0) return;
  const from = ops.slice(0, first).reduce((s, o) => s + weight(o), 0);
  if (calm) return;
  limit = from; paint(); say('Пока тебя не было, заходил Матвей', 5400);
  setTimeout(() => { if (limit === from && !fingers.size) play(from, 4600, () => say('Рисуй поверх. Ничего не пропадёт: всё можно отмотать.')); }, 700);
}

drawTools();
await Promise.race([Promise.all(FONTS.map((_, i) => document.fonts.load(fontOf(i, 40), 'Яж куда на пары').catch(() => {}))), new Promise((r) => setTimeout(r, 2500))]);
let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* начнём с примера */ }
ops = Array.isArray(kept) ? kept : sample();
hold(); look(); refresh();
sound.file().then(() => { if (!replay) paint(); }, () => {});
if (!Array.isArray(kept)) { await Promise.race([image('img/dog.jpg').decode(), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}); visit(); }
document.fonts.ready.then(() => { if (!replay) paint(); });
