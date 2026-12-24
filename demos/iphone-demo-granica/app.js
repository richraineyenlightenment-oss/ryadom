const $ = (s, root = document) => root.querySelector(s);
const app = $('#app'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Данные. Всё, что стоит у Матвея, в демо условное. ----------

const ITEMS = [
  { id: 'forest', h: 470, time: 'вечером', a: 'img/forest.jpg', b: 'img/forest.jpg', turn: true, mine: 'Собака быстрее выдержки', his: 'Перевернул. Дорога стала небом', alt: 'Собака бежит по осенней лесной дороге, кадр смазан' },
  { id: 'yard', h: 210, time: 'вечером', his: 'Во дворе пусто. Слышно, как снег съезжает с крыши' },
  { id: 'beat', h: 260, time: 'днём', sound: ['snd/beat.wav'], mine: 'Новый бит', his: 'Послушал через стену' },
  { id: 'hills', h: 330, time: 'утром', a: 'img/hills.jpg', mine: 'Здесь не ловит', alt: 'Горный хребет' },
];
const CUTS = [
  { id: 'phrase', words: ['Я не', 'вернусь', 'сегодня', 'один'], from: 2, at: 54, name: 'Где остановить фразу', text: 'Потяни. Каждое следующее слово отменяет то, что ты уже понял.' },
  { id: 'fence', two: ['Покрась забор.', 'Не каждому доверят такой забор.'], at: 84, snap: [8, 84], name: 'Просьба и привилегия', text: 'Марк Твен, «Том Сойер», глава 2. Работа та же. Том поменял только слова, и друг сам отдал яблоко, чтобы покрасить.' },
  { id: 'pause', sound: ['snd/steps.wav', 'snd/pause.wav'], at: 40, name: 'Шаги подряд и шаги с паузой', text: 'Шаги и дверь. Справа перед ударом вырезаны два шага. Послушай, а потом сдвинь границу правее удара.' },
];

const KEY = 'ryadom-demo-2';
const state = Object.assign({ kept: {}, added: [], look: { a: ['#ff5233', 0], b: ['#bfd9ff', 1] } }, (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } };

// ---------- Вкус принадлежит людям: у каждой половины свой цвет и шрифт ----------

const COLORS = [['#ff5233', 'томатный'], ['#bfd9ff', 'небесный'], ['#ffffff', 'белый'], ['#111111', 'чёрный'], ['#1f3dff', 'синий'], ['#ffcf24', 'жёлтый'], ['#14613a', 'зелёный'], ['#d3f04a', 'лаймовый'], ['#c8b4ff', 'сиреневый'], ['#ffb3cf', 'розовый'], ['#6b1d2a', 'винный'], ['#8d8a83', 'серый']];
const FONTS = [['Golos Text', 600, 1], ['Old Standard TT', 400, 1.12], ['JetBrains Mono', 500, .88], ['Unbounded', 500, .8], ['Oswald', 500, 1.08], ['Pangolin', 400, 1.04]];
/** Чёрные или белые буквы: что контрастнее на выбранном цвете. */
const ink = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const l = .2126 * r + .7152 * g + .0722 * b;
  return (l + .05) / .05 > 1.05 / (l + .05) ? '#000000' : '#ffffff';
};
function dress() {
  for (const s of ['a', 'b']) {
    const [color, font] = state.look[s], [family, weight, size] = FONTS[font];
    const set = { c: color, i: ink(color), f: `"${family}",system-ui,sans-serif`, w: weight, z: size };
    for (const [k, v] of Object.entries(set)) app.style.setProperty(`--${k}${s}`, v);
  }
}
dress();

// ---------- Граница: один жест на всё приложение ----------

function edge(host, { at, min = 4, max = 96, snap, by = '64%', label, onMove }) {
  const el = document.createElement('div');
  el.className = 'edge';
  el.style.setProperty('--by', by);
  el.innerHTML = '<button role="slider" aria-valuemin="0" aria-valuemax="100"></button>';
  const knob = $('button', el);
  knob.setAttribute('aria-label', label);
  host.append(el);
  let x = at, raf = 0;
  const draw = () => {
    host.style.setProperty('--e', `${x}%`);
    knob.setAttribute('aria-valuenow', Math.round(x));
    onMove?.(x);
  };
  const go = (to) => {
    cancelAnimationFrame(raf);
    if (calm) { x = to; return draw(); }
    let v = 0, last = performance.now();
    const step = (t) => {
      const dt = Math.min(.032, (t - last) / 1000); last = t;
      v += ((to - x) * 210 - v * 24) * dt; x += v * dt;
      const done = Math.abs(to - x) < .05 && Math.abs(v) < .5;
      if (done) x = to;
      draw();
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    cancelAnimationFrame(raf);
    const box = host.getBoundingClientRect(), start = x, from = e.clientX;
    let speed = 0, prev = e.clientX, time = e.timeStamp;
    el.setPointerCapture(e.pointerId);
    const move = (m) => {
      const dt = Math.max(1, m.timeStamp - time);
      speed = speed * .6 + ((m.clientX - prev) / dt) * .4; prev = m.clientX; time = m.timeStamp;
      x = clamp(start + ((m.clientX - from) / box.width) * 100, min, max);
      draw();
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      const aim = x + (speed * 140 / box.width) * 100;
      go(snap ? snap.reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a)) : x);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  knob.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -4, ArrowDown: -4, ArrowRight: 4, ArrowUp: 4 }[e.key];
    if (!d) return;
    e.preventDefault(); x = clamp(x + d, min, max); draw();
  });
  draw();
  return { get x() { return x; }, go, stop: () => cancelAnimationFrame(raf) };
}

// ---------- Звук: две версии идут одновременно, граница решает, какую слышно ----------

/** 64 столбика громкости для рисунка волны. */
function shape(buffer) {
  const c = buffer.getChannelData(0), s = c.length / 64;
  const r = Array.from({ length: 64 }, (_, i) => { let m = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j++) m += c[j] ** 2; return Math.sqrt(m / s); });
  const top = Math.max(...r) || 1;
  return r.map((v) => (v / top) ** 1.3);
}
const sound = {
  ctx: null, loads: {}, peaks: {}, nodes: null, cut: 62,
  file([url, other]) {
    this.loads[url] ??= (async () => {
      const read = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return new OfflineAudioContext(1, 1, 24000).decodeAudioData(await r.arrayBuffer()); };
      const dry = await read(url), second = other ? await read(other) : await this.wall(dry);
      this.peaks[url] = [dry, second].map(shape);
      return { a: dry, b: second };
    })();
    this.loads[url].catch(() => { delete this.loads[url]; });
    return this.loads[url];
  },
  /** «Через стену»: верх съеден, осталась комната. */
  async wall(dry) {
      const n = dry.length, off = new OfflineAudioContext(1, n * 2, 24000);
      const src = off.createBufferSource(); src.buffer = dry; src.loop = true;
      const low = off.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 330; low.Q.value = 1.1;
      const room = off.createConvolver(), ir = off.createBuffer(1, 24000 * 1.1, 24000), d = ir.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 4200);
      room.buffer = ir;
      const wet = off.createGain(), direct = off.createGain(); wet.gain.value = .55; direct.gain.value = 1.5;
      src.connect(low); low.connect(direct).connect(off.destination); low.connect(room).connect(wet).connect(off.destination);
      src.start();
      // Второй круг уже содержит хвост комнаты от первого, поэтому петля без шва.
      const far = (await off.startRendering()).getChannelData(0).slice(n);
      const top = far.reduce((m, v) => Math.max(m, Math.abs(v)), 0), k = .8 / (top || 1);
      const wetBuf = new AudioBuffer({ length: n, sampleRate: 24000 });
      wetBuf.copyToChannel(far.map((v) => v * k), 0);
      return wetBuf;
  },
  async play(url) {
    // Контекст создаём прямо в касании, иначе айфон не даст звук.
    this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* старый iOS */ }
    const awake = this.ctx.resume();
    const buf = await this.file(url); await awake;
    this.stop();
    const t = this.ctx.currentTime + .03, n = { t, len: buf.a.duration };
    for (const s of ['a', 'b']) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = buf[s]; src.loop = true; g.gain.value = 0;
      src.connect(g).connect(this.ctx.destination); src.start(t);
      n[s] = { src, g };
    }
    this.nodes = n;
  },
  stop() { if (this.nodes) for (const s of ['a', 'b']) this.nodes[s].src.stop(); this.nodes = null; },
  /** Место в круге 0…1; заодно переводит громкость на нужную сторону. */
  tick() {
    const n = this.nodes; if (!n) return null;
    const at = Math.max(0, this.ctx.currentTime - n.t) % n.len / n.len, left = at * 100 < this.cut;
    n.a.g.gain.setTargetAtTime(left ? 1 : 0, this.ctx.currentTime, .008);
    n.b.g.gain.setTargetAtTime(left ? 0 : 1, this.ctx.currentTime, .008);
    return at;
  },
};
const wave = (peaks, side) => `<svg class="wave" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--i${side})" d="${peaks.map((p, i) => { const h = Math.max(.6, p * 40); return `M${i + .14} ${50 - h}h.72v${h * 2}h-.72z`; }).join('')}"/></svg>`;
const waves = (s) => { const p = sound.peaks[s[0]]; return p ? [wave(p[0], 'a'), wave(p[1], 'b')] : ['', '']; };
const halves = (s) => { const [a, b] = waves(s); return `<span class="half a">${a}</span><span class="half b">${b}</span>`; };

// ---------- День ----------

/** На узкой стороне слова не помещаются, поэтому ждут, пока её откроют. */
const narrow = (x) => (x < 32 ? 'thin-a' : x > 72 ? 'thin-b' : '');
const label = (item, side) => {
  const text = side === 'a' ? item.mine : item.his;
  return text ? `<span class="cell ${side}"><span class="tag"><small>${esc(item.time)}</small><span class="say">${esc(text)}</span></span></span>` : '';
};
function row(item) {
  const kept = state.kept[item.id];
  const inside = item.sound ? halves(item.sound)
    : (item.a ? `<span class="half a"><img src="${esc(item.a)}" alt="${esc(item.alt ?? '')}"></span>` : '')
    + (item.b ? `<span class="half b"><img src="${esc(item.b)}" alt=""${item.turn ? ' class="turn"' : ''}></span>` : '');
  const opens = item.sound || item.b || item.added;
  const style = `height:${item.h}px${kept === undefined ? '' : `;--e:${kept}%`}`;
  const body = inside + label(item, 'a') + label(item, 'b') + (kept === undefined ? '' : '<span class="kept"></span>');
  const tight = kept === undefined ? '' : narrow(kept);
  return opens ? `<button class="row ${tight}" data-id="${esc(item.id)}" style="${style}">${body}</button>` : `<div class="row" style="${style}">${body}</div>`;
}
const all = () => [...state.added, ...ITEMS];
function drawDay() { $('#rows').innerHTML = all().map(row).join(''); }
$('#rows').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openThing(all().find((i) => i.id === b.dataset.id), b); });

drawDay();
const dayEdge = edge($('#day'), { at: 62, min: 14, max: 88, snap: [22, 62, 84], by: '44%', label: 'Граница между твоим днём и днём Матвея', onMove: (x) => { $('#day').className = narrow(x); } });
sound.file(ITEMS[2].sound).then(drawDay, () => {});
// Один раз приоткрыться: видно, что край живой.
if (!calm) setTimeout(() => { if (dayEdge.x === 62) { dayEdge.go(50); setTimeout(() => dayEdge.go(62), 420); } }, 900);

// ---------- Вещь ----------

const view = $('#view');
let back = null;
const swap = (change) => (document.startViewTransition && !calm ? document.startViewTransition(change) : change());

function openThing(item, from) {
  back = from;
  const pair = item.b || item.sound;
  view.innerHTML = `<div class="stage">${item.sound
    ? `<div class="side a"></div><div class="side b"></div>${halves(item.sound)}<span class="head" hidden></span>`
    : (item.a ? `<img src="${esc(item.a)}" alt="${esc(item.alt ?? '')}">` : `<div class="side a"></div><p class="phrase whole">${esc(item.mine)}</p>`) + (item.b ? `<span class="half b"><img src="${esc(item.b)}" alt=""${item.turn ? ' class="turn"' : ''}></span>` : '')}
    ${pair ? '<span class="names a">твоё</span><span class="names b">Матвей</span>' : ''}</div>
    <button class="back">День</button>
    <div class="foot"><p class="say"></p><div class="acts">
      ${item.sound ? '<button class="plain play">Слушать</button>' : ''}
      ${pair ? '<button class="solid keep"></button>' : ''}
      ${item.added ? '<button class="plain drop">Убрать из дня</button>' : ''}</div></div>`;
  const say = $('.foot p', view), keep = $('.keep', view), stage = $('.stage', view);
  say.textContent = item.sound ? 'До границы звучит твоё, после неё его' : item.his ?? (item.a ? item.mine : '') ?? '';
  let live = true, line = null;
  if (pair) {
    const kept = state.kept[item.id];
    const words = () => { keep.textContent = state.kept[item.id] === undefined ? 'Оставить так' : 'Вернуть как было'; };
    line = edge(stage, { at: kept ?? 62, label: 'Граница между твоей версией и версией Матвея', onMove: (x) => {
      sound.cut = x;
      // Подвинули оставленное — значит, решают заново.
      if (state.kept[item.id] !== undefined && Math.abs(x - state.kept[item.id]) > 1) { delete state.kept[item.id]; save(); words(); }
    } });
    words();
    keep.onclick = () => {
      if (state.kept[item.id] === undefined) { state.kept[item.id] = Math.round(line.x * 10) / 10; save(); close(); }
      else { delete state.kept[item.id]; save(); words(); line.go(62); }
    };
  }
  if (item.sound) player(stage, $('.play', view), item.sound, () => live, () => { sound.cut = line.x; }, () => { say.textContent = 'Звук не загрузился. Нажми ещё раз.'; });
  const close = () => {
    live = false; line?.stop(); sound.stop(); closeThing = null;
    swap(() => { view.hidden = true; view.innerHTML = ''; drawDay(); });
    $(`[data-id="${CSS.escape(item.id)}"]`)?.focus({ preventScroll: true });
  };
  closeThing = close;
  $('.back', view).onclick = close;
  if (item.added) $('.drop', view).onclick = () => { state.added = state.added.filter((i) => i.id !== item.id); delete state.kept[item.id]; save(); close(); };
  swap(() => { view.hidden = false; });
  $('.back', view).focus({ preventScroll: true });
}
let closeThing = null;

/** Кнопка «Слушать» и бегущая черта. Общая для вещи и для примера. */
function player(stage, play, files, alive, aim, fail) {
  const head = $('.head', stage);
  play.onclick = async () => {
    if (play.dataset.on) { sound.stop(); return; }
    play.disabled = true;
    try {
      await sound.play(files); if (!alive()) { sound.stop(); return; }
      aim(); play.textContent = 'Пауза'; play.dataset.on = 1;
      const mine = sound.nodes;
      const frame = () => {
        if (sound.nodes !== mine) { head.hidden = true; play.textContent = 'Слушать'; delete play.dataset.on; return; }
        head.hidden = false; head.style.left = `${sound.tick() * 100}%`; requestAnimationFrame(frame);
      };
      frame();
    } catch { fail(); } finally { play.disabled = false; }
  };
}

// ---------- Открыть: три в день и конец ----------

const find = $('#find');
const phrase = (n) => CUTS[0].words.slice(0, n).join(' ') + '.';
const inside = (c) => (c.words ? '<p class="phrase"></p><p class="phrase half b" aria-hidden="true"></p>'
  : c.two ? `<p class="phrase half a">${c.two[0]}</p><p class="phrase half b">${c.two[1]}</p>`
  : `<div class="waves">${halves(c.sound)}</div><span class="head" hidden></span>`);
find.innerHTML = CUTS.map((c) => `<article class="cut" data-cut="${c.id}"><div class="stage"><div class="side a"></div><div class="side b"></div>${inside(c)}</div>
  <div class="foot"><p>${c.text}</p><div class="acts">${c.sound ? '<button class="plain play">Слушать</button>' : ''}<button class="solid">Взять в день</button></div></div></article>`).join('')
  + `<article class="cut last"><p class="phrase">На сегодня всё</p><p>Трёх хватит. Возьми одну вещь и сделай с ней что-нибудь своё.</p><button class="solid">Вернуться в день</button></article>`;
CUTS.forEach((c) => {
  const art = $(`[data-cut="${c.id}"]`), stage = $('.stage', art);
  let shown = 0;
  const line = edge(stage, { at: c.at, snap: c.snap, by: '84%', label: c.name, onMove: (x) => {
    if (c.sound) sound.cut = x;
    if (!c.words) return;
    const n = clamp(1 + Math.round((x - 12) / 26), 1, 4);
    if (n === shown) return;
    shown = n;
    const at = Math.max(c.from, n); // короче «Я не вернусь» это уже не фраза
    const html = c.words.map((w, i) => `<span class="${i < at ? '' : 'off'}">${w}${i === at - 1 ? '.' : ''}</span>`).join('');
    stage.querySelectorAll('.phrase').forEach((p) => { p.innerHTML = html; });
  } });
  if (c.sound) {
    player(stage, $('.play', art), c.sound, () => !find.hidden, () => { sound.cut = line.x; }, () => { $('.foot p', art).textContent = 'Звук не загрузился. Нажми ещё раз.'; });
    sound.file(c.sound).then(() => { $('.waves', art).innerHTML = halves(c.sound); }, () => {});
  }
  const take = $('.solid', art);
  take.onclick = () => {
    const base = { id: `${c.id}-${Date.now()}`, added: true, time: 'сейчас' };
    const item = c.words ? { ...base, h: 190, mine: phrase(Math.max(c.from, shown)) } : c.two ? { ...base, h: 190, mine: c.two[line.x < 50 ? 1 : 0] } : { ...base, h: 260, sound: c.sound, mine: 'Шаги' };
    if (c.sound) state.kept[item.id] = Math.round(line.x);
    state.added.unshift(item); save(); drawDay();
    take.textContent = 'Лежит в твоём дне'; take.disabled = true;
    setTimeout(() => { take.textContent = 'Взять в день'; take.disabled = false; }, 2200);
  };
});
$('.last .solid').onclick = () => go('day');

function go(name) {
  sound.stop();
  for (const n of ['day', 'find']) { $(`#${n}`).hidden = n !== name; $(`#to-${n}`).toggleAttribute('aria-current', n === name); }
  $(`#to-${name}`).setAttribute('aria-current', 'page');
}
$('#to-day').onclick = () => go('day');
$('#to-find').onclick = () => { go('find'); find.scrollTop = 0; };
find.addEventListener('scroll', () => sound.stop(), { passive: true });

// ---------- Цвет и шрифт половины. В демо можно примерить за обоих ----------

const look = $('#look');
let who = 'a';
function drawLook() {
  const [color, font] = state.look[who];
  look.innerHTML = `<div class="who"><button data-who="a" aria-pressed="${who === 'a'}">Ты</button><button data-who="b" aria-pressed="${who === 'b'}">Матвей</button><button class="done">Готово</button></div>
    <div class="colors">${COLORS.map(([c, n]) => `<button data-c="${c}" aria-label="${n}" aria-pressed="${c === color}" style="background:${c};color:${ink(c)}"></button>`).join('')}</div>
    <div class="fonts">${FONTS.map(([f, w, z], i) => `<button data-f="${i}" aria-label="${f}" aria-pressed="${i === font}" style="font:${w} ${Math.round(21 * z)}px '${f}'">Рядом</button>`).join('')}</div>
    <p>${who === 'a' ? 'Так твою половину увидит Матвей.' : 'В приложении это выбирает сам Матвей. Здесь можно примерить.'}</p>`;
}
look.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.className === 'done') { look.hidden = true; dayEdge.go(62); $(who === 'a' ? '#me' : '#he').focus(); return; }
  if (b.dataset.who) { who = b.dataset.who; dayEdge.go(who === 'a' ? 62 : 38); }
  if (b.dataset.c) state.look[who][0] = b.dataset.c;
  if (b.dataset.f) state.look[who][1] = Number(b.dataset.f);
  const key = ['who', 'c', 'f'].find((k) => b.dataset[k]), value = b.dataset[key];
  save(); dress(); drawLook(); $(`[data-${key}="${value}"]`, look).focus();
};
for (const [id, side] of [['#me', 'a'], ['#he', 'b']]) $(id).onclick = () => { who = side; drawLook(); look.hidden = false; $('#scroll').scrollTop = 0; dayEdge.go(side === 'a' ? 62 : 38); $('.who button', look).focus({ preventScroll: true }); };

// ---------- Положить ----------

const add = $('#add');
/** Уменьшает фото и делает вторую, более контрастную версию. */
async function develop(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, c.width, c.height);
  const a = c.toDataURL('image/jpeg', .72), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  const curve = Uint8ClampedArray.from({ length: 256 }, (_, i) => { const v = i / 255; return 255 * clamp((v < .5 ? 4 * v ** 3 : 1 - 4 * (1 - v) ** 3) * 1.12 - .03, 0, 1); });
  for (let i = 0; i < p.length; i += 4) for (let j = 0; j < 3; j++) p[i + j] = curve[p[i + j]];
  g.putImageData(d, 0, 0);
  return { a, b: c.toDataURL('image/jpeg', .72), c, g, im, ratio: c.height / c.width };
}
function openAdd() {
  let photo = null, line = null;
  add.innerHTML = `<div class="side a"></div><button class="back">Назад</button><div class="pic" hidden></div>
    <textarea id="words" maxlength="240" placeholder="Что хочется показать" aria-label="Что хочется показать"></textarea>
    <small>Это демо: всё останется только на этом телефоне.</small>
    <div class="bar"><label class="plain"><input id="photo" type="file" accept="image/*">Фото</label><button class="solid" disabled>Положить в день</button></div>`;
  const pic = $('.pic', add), words = $('#words', add), put = $('.solid', add), note = $('small', add);
  const ready = () => { put.disabled = !photo && !words.value.trim(); };
  words.oninput = ready;
  $('.back', add).onclick = () => { line?.stop(); add.hidden = true; $('#to-add').focus(); };
  $('#photo', add).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    note.textContent = 'Проявляю…';
    try {
      photo = await develop(file);
      line?.stop();
      pic.hidden = false; words.className = 'under';
      pic.innerHTML = `<div class="stage"><img src="${photo.a}" alt="Твоё фото"><span class="half b"><img src="${photo.b}" alt=""></span><span class="names a">как снято</span><span class="names b">контрастнее</span></div>`;
      line = edge($('.stage', pic), { at: 50, min: 0, max: 100, label: 'Граница между снятым и обработанным' });
      note.textContent = 'Останется так, как стоит граница. Только на этом телефоне.';
    } catch { photo = null; note.textContent = 'Это фото не открылось. Попробуй другое.'; }
    ready();
  };
  put.onclick = () => {
    const item = { id: `own-${Date.now()}`, added: true, time: new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }), mine: words.value.trim() };
    item.h = item.mine ? 210 : 0;
    if (photo) {
      const { c, g, im } = photo, x = Math.round(c.width * line.x / 100);
      if (x > 0) g.drawImage(im, 0, 0, im.naturalWidth * x / c.width, im.naturalHeight, 0, 0, x, c.height);
      item.a = c.toDataURL('image/jpeg', .72);
      item.h = Math.round(clamp(300 * photo.ratio, 240, 460));
    }
    state.added.unshift(item);
    if (!save()) { state.added.shift(); note.textContent = 'На телефоне не хватило места. Убери что-нибудь из дня.'; return; }
    line?.stop(); add.hidden = true; drawDay(); go('day'); $('#scroll').scrollTop = 0; $('#to-day').focus();
  };
  add.hidden = false;
  $('.back', add).focus();
}
$('#to-add').onclick = openAdd;
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!add.hidden) $('.back', add).click(); else if (!look.hidden) $('.done', look).click(); else closeThing?.(); } });
