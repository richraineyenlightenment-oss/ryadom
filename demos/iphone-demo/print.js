// Печать: лист хранится как список действий и печатается двумя красками друга и твоей.
// Краски прозрачные, поэтому там, где вы пересеклись, сам собой появляется третий цвет.

export const W = 1000, H = 1980;
export const BLACK = '#17130f';
export const FONTS = [['Dela Gothic One', 400], ['Sofia Sans Extra Condensed', 900], ['Oi', 400], ['Old Standard TT', 700], ['Handjet', 700], ['Pangolin', 400]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const fontOf = (i, size) => `${FONTS[i][1]} ${size}px "${FONTS[i][0]}", sans-serif`;
/** Предсказуемая «случайность»: при повторной печати всё ложится точно так же. */
export const noise = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
export const colorOf = (sheet, ink) => (ink === 'k' ? (sheet.dark ? '#f2f6ff' : BLACK) : ink === 'p' ? sheet.paper : sheet.inks[ink]);

// ---------- Фото становится растром ----------

const images = {}, screens = {};
export function image(src) {
  if (!images[src]) { const im = new Image(); images[src] = im; im.src = src; im.ready = im.decode().then(() => { im.ok = true; }, () => {}); }
  return images[src];
}
/** deep — чёрная краска берёт только тени, цветная держит весь рисунок. Угол растра у каждой свой. */
function screen(src, color, deep, dark) {
  const im = image(src); if (!im.ok) return null;
  return screens[`${color}|${deep}|${dark}|${src}`] ??= (() => {
    const w = 900, h = Math.round(w * im.naturalHeight / im.naturalWidth), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h), p = d.data, lum = new Uint8Array(w * h), hist = new Uint32Array(256);
    for (let i = 0; i < lum.length; i++) { lum[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11; hist[lum[i]]++; }
    const level = (q) => { let s = 0; for (let v = 0; v < 256; v++) if ((s += hist[v]) >= q * lum.length) return v; return 255; };
    const lo = level(.02), hi = level(.95), [r, gr, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const a = deep ? .79 : .26, k = 6.283 / (deep ? 6.5 : 8), cos = Math.cos(a) * k, sin = Math.sin(a) * k;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const q = clamp((lum[i] - lo) / (hi - lo || 1), 0, 1), v = dark ? 1 - q * .8 : q, ink = deep ? (1 - v) * 1.9 - 1.02 : (1 - v ** .72) * 1.08;
      const dot = (Math.cos(x * cos + y * sin) + Math.cos(y * cos - x * sin)) / 4 + .5;
      p[i * 4] = r; p[i * 4 + 1] = gr; p[i * 4 + 2] = b; p[i * 4 + 3] = clamp((ink - dot) * 4 + .5, 0, 1) * 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  })();
}

// ---------- Инструменты: след зависит от руки ----------

const puffs = {};
const puff = (color) => puffs[color] ??= (() => {
  const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 'ff'], [.35, 'b0'], [.7, '38'], [1, '00']]) r.addColorStop(at, color + a);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c;
})();
const STROKES = {
  pen(g, o, i, ax, ay, bx, by) { g.lineCap = 'round'; g.lineWidth = clamp(10 - Math.hypot(bx - ax, by - ay) * .09, 3.5, 10); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); },
  marker(g, o, i, ax, ay, bx, by) { const n = 17, m = -12; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ax - n, ay - m); g.lineTo(ax + n, ay + m); g.lineTo(bx + n, by + m); g.lineTo(bx - n, by - m); g.closePath(); g.fill(); g.stroke(); },
  white(g, o, i, ax, ay, bx, by) { g.lineCap = 'round'; g.lineWidth = 20 + noise(o.seed, Math.floor(i / 4)) * 5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); },
  spray(g, o, i, ax, ay, bx, by, color) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 15)), dot = puff(color);
    for (let s = 1; s <= n; s++) {
      const x = ax + (bx - ax) * s / n, y = ay + (by - ay) * s / n;
      g.globalAlpha = .2; g.drawImage(dot, x - 52, y - 52, 104, 104); g.globalAlpha = .8;
      for (let k = 0; k < 4; k++) { const a = noise(o.seed, i * 31 + s * 7 + k) * 6.283, r = 34 + noise(o.seed, i * 17 + s * 5 + k) * 52, d = 1 + noise(o.seed, i + k) * 3; g.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, d, d); }
    }
    g.globalAlpha = 1; g.lineCap = 'round';
    for (const [at, dx, len, wide] of o.drips ?? []) if (at === i) { g.lineWidth = wide; g.beginPath(); g.moveTo(bx + dx, by); g.lineTo(bx + dx, by + len); g.stroke(); }
  },
};
export function strokePart(g, sheet, o, from, to) {
  const color = colorOf(sheet, o.ink); g.fillStyle = g.strokeStyle = color;
  for (let i = Math.max(1, from); i < to; i++) STROKES[o.tool](g, o, i, o.p[i * 2 - 2], o.p[i * 2 - 1], o.p[i * 2], o.p[i * 2 + 1], color);
}

// ---------- Слово: каждая строка растягивается на всю ширину, как в плакатном наборе ----------

function drawWord(g, o) {
  const lines = o.text.split('\n'), row = o.h / lines.length;
  g.font = fontOf(o.font, 200); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const cap = g.measureText(o.font === 5 ? 'х' : 'Н').actualBoundingBoxAscent || 140;
  for (let k = 0; k < (o.n ?? 1); k++) lines.forEach((line, i) => {
    const m = g.measureText(line), left = m.actualBoundingBoxLeft, wide = left + m.actualBoundingBoxRight || 1;
    g.save(); g.translate(-o.w / 2 + k * (o.dx ?? 0), -o.h / 2 + row * (i + 1) - row * .06 + k * (o.dy ?? 0));
    g.scale(o.w / wide, row * .9 / cap); g.fillText(line, left, 0); g.restore();
  });
}
/** Ширина слова без растяжения при заданной высоте. */
const ruler = canvas(1, 1).getContext('2d');
export function natural(text, font, h) { ruler.font = fontOf(font, 200); const m = ruler.measureText(text), cap = ruler.measureText(font === 5 ? 'х' : 'Н').actualBoundingBoxAscent || 140; return (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * h * .9 / cap; }

function drawThing(g, sheet, o, ink, wave) {
  g.save(); g.translate(o.x, o.y); g.rotate(o.r ?? 0); g.fillStyle = colorOf(sheet, ink);
  if (o.t === 'c') { if (o.disc) { g.beginPath(); g.ellipse(0, 0, o.w / 2, o.h / 2, 0, 0, 7); g.fill(); } else g.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); }
  if (o.t === 'w') drawWord(g, o);
  if (o.t === 'f') { const s = screen(o.src, colorOf(sheet, ink), ink === 'k', !!sheet.dark); if (s) { const at = o.inks.indexOf(ink) * 5; g.drawImage(s, -o.w / 2 + at, -o.h / 2 + at, o.w, o.h); } }
  if (o.t === 'z') { const s = o.w / wave.length; wave.forEach((v, i) => g.fillRect(-o.w / 2 + i * s, -Math.max(3, v * o.h / 2), s * .64, Math.max(6, v * o.h))); }
  g.restore();
}

// Краска ложится чуть неровно: мелкие непропечатки, как на ризографе.
let grain;
function mottle(g, w, h) {
  grain ??= (() => { const c = canvas(300, 300), q = c.getContext('2d'), d = q.createImageData(300, 300); for (let i = 0; i < 90000; i++) d.data[i * 4 + 3] = Math.random() < .07 ? 60 + Math.random() * 120 : 0; q.putImageData(d, 0, 0); return c; })();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
}

const points = (o) => o.p.length / 2;
export const weight = (o) => (o.p ? Math.max(8, points(o)) : 24);
export const length = (ops) => ops.reduce((s, o) => s + weight(o), 0);

export class Press {
  constructor(target, scale) {
    this.c = target; target.width = W * scale; target.height = H * scale; this.k = scale;
    this.g = target.getContext('2d'); this.base = canvas(target.width, target.height); this.b = this.base.getContext('2d');
    this.layer = canvas(target.width, target.height); this.l = this.layer.getContext('2d'); this.done = []; this.wave = Array(56).fill(.1);
  }
  clearLayer() { this.l.setTransform(1, 0, 0, 1, 0, 0); this.l.clearRect(0, 0, this.c.width, this.c.height); this.l.setTransform(this.k, 0, 0, this.k, 0, 0); }
  over(g, ink) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = ink === 'p' ? 'source-over' : this.sheet.dark ? 'screen' : 'multiply'; g.drawImage(this.layer, 0, 0); g.globalCompositeOperation = 'source-over'; }
  /** Один оттиск. part меньше единицы — лист ещё под валиком. */
  stamp(g, o, part = 1) {
    if (o.t === 'm') return this.shift(g, o, Math.floor(points(o) * part));
    for (const ink of o.inks ?? [o.ink]) {
      this.clearLayer(); const l = this.l;
      if (o.p) strokePart(l, this.sheet, o, 0, Math.floor(points(o) * part));
      else {
        l.save(); if (part < 1) { l.beginPath(); l.rect(0, 0, W, H * part); l.clip(); }
        drawThing(l, this.sheet, o, ink, this.wave); l.restore();
        if (o.t !== 'f') mottle(l, this.c.width, this.c.height);
      }
      this.over(g, ink);
    }
  }
  /** Сдвиг копии: строки листа едут за пальцем, как оригинал на стекле ксерокса. */
  shift(g, o, n) {
    const off = new Map();
    for (let i = 1; i < n; i++) { const [ax, ay, bx, by] = o.p.slice(i * 2 - 2, i * 2 + 2), s = by > ay ? 4 : -4, m = Math.max(1, Math.abs(by - ay) / 4); for (let k = 0; k <= m; k++) off.set(Math.round((ay + s * k) / 4), ax + (bx - ax) * k / m - o.p[0]); }
    this.clearLayer(); this.l.setTransform(1, 0, 0, 1, 0, 0); this.l.drawImage(g.canvas, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); const w = this.c.width, row = 4 * this.k;
    for (const [y, dx] of off) { const x = Math.round(dx * this.k), t = Math.floor(y * row), hh = Math.ceil(row) + 1; if (t < 0 || t >= this.c.height) continue; g.drawImage(this.layer, 0, t, w, hh, x, t, w, hh); g.drawImage(this.layer, 0, t, w, hh, x - Math.sign(x || 1) * w, t, w, hh); }
  }
  /** Печатает действия до места limit. Готовое не перепечатывается. */
  show(sheet, ops, limit = Infinity) {
    let n = 0, at = 0; while (n < ops.length && at + weight(ops[n]) <= limit) at += weight(ops[n++]);
    if (this.sheet !== sheet || this.done.length > n || this.done.some((o, i) => o !== ops[i])) {
      this.sheet = sheet; this.done = []; this.b.setTransform(1, 0, 0, 1, 0, 0); this.b.fillStyle = sheet.paper; this.b.fillRect(0, 0, this.c.width, this.c.height);
    }
    while (this.done.length < n) { const o = ops[this.done.length]; this.stamp(this.b, o); this.done.push(o); }
    this.blit(); if (n < ops.length && limit > at) this.stamp(this.g, ops[n], (limit - at) / weight(ops[n]));
  }
  blit() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.globalCompositeOperation = 'source-over'; this.g.drawImage(this.base, 0, 0); }
  forget() { this.sheet = null; this.done = []; }
}
