import { FONTS, H, Press, W, colorOf, fontOf, image, length, natural, noise, strokePart } from './print.js';
import { PAIRS, samples } from './sheets.js';

const $ = (s, root = document) => root.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 10);
const NAME = { a: 'Микита', b: 'Матвей' }, TO = { a: 'Миките', b: 'Матвею' };
const MOVES = 7;
const other = (s) => (s === 'a' ? 'b' : 'a');
const inkOn = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .2 ? '#17130f' : '#ffffff'; };
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// ---------- Память. Черновик хода лежит тут же: можно уйти посреди хода и вернуться ----------

const KEY = 'ryadom-seven-1';
let db = null; try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* начнём с примеров */ }
db ??= { me: 'a', sheets: samples(), draft: null };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { say('Память телефона заполнена. Сними что-нибудь со стены.'); } };
const turn = (s) => (s.moves.length % 2 ? other(s.start) : s.start);
const mine = () => db.sheets.filter((s) => !s.done && turn(s) === db.me);
const ops = (s) => s.moves.flat();

// ---------- Подсказки хода: первый шаг уже придуман ----------

const DARES = [
  ['Обведи то, что здесь главное', 'draw', 'marker'], ['Подпиши одним словом', 'word'], ['Спрячь что-нибудь белым', 'draw', 'white'],
  ['Сдвинь копию, пока не станет смешно', 'shift'], ['Пририсуй этому глаза', 'draw', 'pen'], ['Испорти самое красивое место', 'draw', 'spray'],
  ['Добавь то, что видишь сейчас перед собой', 'photo'], ['Ответь одним словом', 'word'], ['Поставь один лишний предмет', 'draw', 'marker'],
];

const app = $('#app'), table = $('#table'), top = $('#top'), foot = $('#foot'), desk = $('#desk'), paper = $('#paper'), listen = $('#listen');
const press = new Press(paper, 1.5), under = new Press($('#next'), .5);
let mode = 'now', sheet = null, skipped = new Set(), limit = Infinity, anim = 0;
let draft = [], tool = 'marker', kind = 'draw', ink = 'a', held = null, dare = DARES[0];

const say = (text, action, run) => {
  const n = $('#note'); n.innerHTML = ''; n.append(text); clearTimeout(say.t);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { n.hidden = true; run(); }; n.append(b); }
  n.style.bottom = `${table.hidden || table.className === 'quiet' ? 92 : foot.offsetHeight + 8}px`; n.hidden = false; say.t = setTimeout(() => { n.hidden = true; }, action ? 9000 : 4200);
};
const paint = () => { if (!sheet) return; const list = [...ops(sheet), ...draft, ...(held ? [held] : [])]; press.show(sheet, list, limit); };
let queued = false; const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } };

// ---------- Сейчас: одна вещь на экране, один вопрос, никаких счётчиков ----------

function dress(color) { table.style.setProperty('--bg', color); table.style.setProperty('--fg', inkOn(color)); $('meta[name=theme-color]').content = color; }
const dots = (s, extra = 0) => `<div class="moves" role="img" aria-label="Ход ${s.moves.length + extra} из ${MOVES}">${Array.from({ length: MOVES }, (_, i) => (i < s.moves.length + extra ? `<i style="background:${s.inks[i % 2 ? other(s.start) : s.start]}"></i>` : '<i></i>')).join('')}</div>`;

function now(replay = true) {
  $('#note').hidden = true;
  cancelAnimationFrame(anim); stopSound(); mode = 'now'; draft = []; held = null; limit = Infinity; table.className = ''; $('#wall').hidden = true; table.hidden = false;
  if (db.draft) { const s = db.sheets.find((q) => q.id === db.draft.id && !q.done && turn(q) === db.me); if (s) { sheet = s; begin(db.draft.ops); return; } db.draft = null; }
  const list = mine().filter((s) => !skipped.has(s.id)); sheet = list[0] ?? null;
  if (!sheet) return rest();
  const last = other(db.me); dress(sheet.inks[last]);
  desk.hidden = false; $('#next').hidden = !list[1]; if (list[1]) under.show(list[1], ops(list[1]));
  top.innerHTML = `<div style="flex:1"><h1>${sheet.moves.length ? `${NAME[last]} сходил` : 'Твоё начало'}</h1>${dots(sheet)}</div><button id="to-wall">Стена</button>`;
  foot.innerHTML = '<div class="line"><button class="soft" id="skip">Не сейчас</button><button class="go" id="act">Мой ход</button></div>';
  $('#to-wall').onclick = wall; $('#act').onclick = () => begin(); $('#skip').onclick = () => { skipped.add(sheet.id); fly(-1, now); };
  fit(); const all = ops(sheet), was = length(sheet.moves.slice(0, -1).flat());
  if (replay && !calm && sheet.moves.length) { limit = was; paint(); setTimeout(() => mode === 'now' && limit === was && play(was, clamp((length(all) - was) * 11, 700, 2600)), 380); } else paint();
  putListen();
}
/** Рука друга появляется при тебе. */
function play(from, ms, done) {
  cancelAnimationFrame(anim); const s = sheet, end = length(ops(s)), t0 = performance.now();
  const step = (t) => { if (sheet !== s) return; const k = Math.min(1, (t - t0) / ms); limit = k < 1 ? from + (end - from) * k : Infinity; paint(); if (k < 1) anim = requestAnimationFrame(step); else done?.(); };
  anim = requestAnimationFrame(step);
}
function rest() {
  sheet = null; desk.hidden = true; listen.hidden = true; const wait = mine().length, his = db.sheets.some((s) => !s.done && turn(s) !== db.me);
  dress('#ffd000'); table.className = 'quiet'; top.innerHTML = '<span style="flex:1"></span><button id="to-wall">Стена</button>';
  foot.innerHTML = `<div class="rest"><i></i><i></i><h1>Пока всё</h1><p>${wait ? 'Отложенные листы никуда не денутся и сами вернутся в другой раз.' : 'Дальше листать нечего. Можно закрыть и жить.'}</p>
    <button class="go" id="start">Бросить начало</button>
    <div class="line">${his ? `<button class="soft" id="hand">Я ${NAME[other(db.me)]}</button>` : ''}${wait ? '<button class="soft" id="again">Показать отложенные</button>' : ''}</div></div>`;
  $('#to-wall').onclick = wall; $('#start').onclick = start; if (his) $('#hand').onclick = hand; if (wait) $('#again').onclick = () => { skipped.clear(); now(); };
}
function hand() { db.me = other(db.me); skipped.clear(); save(); now(); say(`Телефон у тебя, ${NAME[db.me]}`); }

// ---------- Лист на столе ----------

const view = { k: 1, x: 0, y: 0, fit: 1, r: 0 };
function place(el, k, x, y, r) { el.style.width = `${W}px`; el.style.height = `${H}px`; el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${k})`; }
function fit(keep) {
  const w = desk.clientWidth, h = desk.clientHeight; if (!w || !h) return;
  const loose = mode === 'now'; view.fit = Math.min((w - (loose ? 34 : 0)) / W, (h - (loose ? 26 : 0)) / H); view.r = loose ? -1.6 : 0;
  if (!keep) view.k = view.fit; settle(); look();
  place($('#next'), view.fit, (w - W * view.fit) / 2 + 9, (h - H * view.fit) / 2 + 4, 3.4);
}
function settle() {
  const w = desk.clientWidth, h = desk.clientHeight; view.k = clamp(view.k, view.fit, view.fit * 5);
  const hold = (v, size, room) => (size <= room ? (room - size) / 2 : clamp(v, room - size, 0));
  view.x = hold(view.x, W * view.k, w); view.y = hold(view.y, H * view.k, h);
}
const look = () => { place(paper, view.k, view.x, view.y, view.r); putListen(); };
new ResizeObserver(() => fit(view.k > view.fit * 1.02)).observe(desk);
/** Лист уходит в сторону, следующий уже под ним. */
function fly(dir, then) {
  if (calm) return then();
  const at = paper.style.transform;
  paper.animate([{ transform: at }, { transform: `translate(${view.x + dir * desk.clientWidth * 1.35}px,${view.y - 60}px) rotate(${dir * 16}deg) scale(${view.k})` }], { duration: 330, easing: 'cubic-bezier(.5,0,.8,.4)' }).onfinish = () => {
    then(); if (!desk.hidden) paper.animate([{ transform: `${paper.style.transform} translate(6px,26px) scale(.965) rotate(4deg)` }, { transform: paper.style.transform }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1)' });
  };
}

// ---------- Ход ----------

const KINDS = { draw: ['Рисую', '<path d="M4 20l4-1L20 7l-3-3L5 16z"/>'], word: ['Слово', '<path d="M5 6h14M12 6v13M9 19h6"/>'], photo: ['Фото', '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.4"/>'], shift: ['Сдвиг', '<path d="M3 6h12M7 10h14M3 14h12M7 18h14"/>'] };
const TOOLS = { marker: 'Маркер', pen: 'Перо', spray: 'Баллон', white: 'Замазка' };

function begin(kept) {
  $('#note').hidden = true;
  cancelAnimationFrame(anim); limit = Infinity; mode = 'move'; table.className = 'move'; const old = kept ?? sheet.kept; draft = old ?? []; held = null; ink = db.me; dress(sheet.inks[db.me]); $('#next').hidden = true; desk.hidden = false;
  if (!old) { dare = sheet.moves.length ? pick(DARES) : ['Половины хватит. Вторую сделает друг', 'draw', 'marker']; [, kind] = dare; tool = dare[2] ?? 'marker'; if (kind === 'photo' || kind === 'word') kind = 'draw'; }
  moveTop(); tools(); fit(); paint();
}
function moveTop() {
  top.innerHTML = `<button id="away" aria-label="Отложить ход" style="margin-left:-12px">${icon('<path d="M15 5l-7 7 7 7"/>')}</button>${dare[1] === 'word' || dare[1] === 'photo' ? `<button class="dare" id="do">${dare[0]}</button>` : `<p>${dare[0]}</p>`}<button id="other" aria-label="Другая подсказка">${icon('<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>')}</button>`;
  $('#away').onclick = () => { if (held) drop(true); db.draft = null; const kept = draft; const s = sheet; skipped.add(s.id); if (kept.length) { s.kept = kept; say('Черновик лежит на листе'); } save(); now(false); };
  if ($('#do')) $('#do').onclick = () => (dare[1] === 'word' ? askWord() : askPhoto());
  $('#other').onclick = () => { let d; do d = pick(DARES); while (d === dare); dare = d; if (d[1] === 'draw' || d[1] === 'shift') { [, kind] = d; tool = d[2] ?? tool; } moveTop(); tools(); };
}
function tools() {
  if (held) {
    foot.innerHTML = `<div class="sub"><b>Двигай пальцем, крути двумя</b></div><div class="line hold"><button class="soft" id="off" style="background:#17130f;color:#fff">Убрать</button><button class="go" id="else" style="box-shadow:inset 1px 0 #565049">Иначе</button><button class="go" id="ok" style="background:#fff;color:#17130f">Так</button></div>`;
    $('#off').onclick = () => drop(false); $('#ok').onclick = () => drop(true); $('#else').onclick = () => { held = held.src ? layPhoto(held) : layWord(held.text); paint(); };
    return;
  }
  const drawing = kind === 'draw';
  foot.innerHTML = `${drawing ? `<div class="sub" role="group" aria-label="Чем рисовать">${Object.keys(TOOLS).map((t) => `<button data-tool="${t}" aria-label="${TOOLS[t]}" aria-pressed="${t === tool}"><canvas width="174" height="102"></canvas></button>`).join('')}
    <button class="dot" data-ink="${db.me}" aria-label="Своя краска" aria-pressed="${ink !== 'k'}" style="--c:${sheet.inks[db.me]}"></button><button class="dot" data-ink="k" aria-label="Чёрная краска" aria-pressed="${ink === 'k'}" style="--c:#17130f"></button></div>`
    : kind === 'shift' ? '<div class="sub"><b>Веди пальцем сверху вниз с заносом</b></div>' : ''}
    <div class="kinds" role="group" aria-label="Что сделать">${Object.entries(KINDS).map(([k, [n, d]]) => `<button data-kind="${k}" aria-pressed="${k === kind}">${icon(d)}${n}</button>`).join('')}</div>
    <div class="line"><button class="soft" id="undo" aria-label="Отменить" style="background:#17130f;color:#fff" ${draft.length ? '' : 'disabled'}>${icon('<path d="M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>')}</button><button class="go" id="pass" style="background:#fff;color:#17130f" ${draft.length ? '' : 'disabled'}>${sheet.moves.length + 1 === MOVES ? 'Закончить лист' : `Отдать ${TO[other(db.me)]}`}</button></div>`;
  foot.querySelectorAll('[data-tool]').forEach((b) => {
    const g = $('canvas', b).getContext('2d'), t = b.dataset.tool, p = []; for (let i = 0; i < 26; i++) p.push(26 + i * 4.9, 52 + Math.sin(i / 3.1) * 20);
    if (t === 'white') { g.fillStyle = sheet.inks[db.me]; g.fillRect(12, 16, 150, 72); } if (t === 'spray') { g.scale(.62, .62); g.translate(54, 30); }
    strokePart(g, sheet, { tool: t, ink: t === 'white' ? 'p' : ink, seed: 5, p }, 0, 26);
    b.onclick = () => { tool = t; tools(); };
  });
  foot.querySelectorAll('[data-ink]').forEach((b) => { b.onclick = () => { ink = b.dataset.ink; tools(); }; });
  foot.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { const k = b.dataset.kind; if (k === 'word') return askWord(); if (k === 'photo') return askPhoto(); kind = k; tools(); }; });
  $('#undo').onclick = () => { draft = draft.slice(0, -1); keep(); tools(); paint(); };
  $('#pass').onclick = pass;
}
const keep = () => { db.draft = draft.length ? { id: sheet.id, ops: draft } : null; save(); };
const add = (o) => { draft = [...draft, o]; keep(); tools(); paint(); };
function drop(yes) { const o = held; held = null; if (yes) add(o); else { tools(); paint(); } }

function pass() {
  sheet.moves.push(draft); draft = []; db.draft = null; delete sheet.kept; const s = sheet;
  if (s.moves.length >= MOVES) { s.done = true; db.sheets = [s, ...db.sheets.filter((q) => q !== s)]; save(); fly(1, () => { wall(s.id); say('Готово. Лист закончился сам'); }); return; }
  save(); const to = NAME[turn(s)];
  fly(1, () => { now(); say(`Лист у ${to === 'Матвей' ? 'Матвея' : 'Микиты'}`, `Я ${to}`, () => { db.me = turn(s); skipped.clear(); db.sheets = [s, ...db.sheets.filter((q) => q !== s)]; save(); now(false); }); });
}

// ---------- Слово и фото сами встают как в плакате. «Иначе» пробует другую раскладку ----------

let lastLay = -1;
function layWord(text) {
  const t = text.toUpperCase(), one = !text.includes('\n') && text.length < 9, color = pick(ops(sheet).some((o) => o.src) ? ['p', 'p', db.me] : [db.me, db.me, 'k']);
  const lays = [
    () => ({ font: pick([0, 1, 2]), x: 500, y: 230, w: 940, h: one ? 340 : 400 }), () => ({ font: pick([0, 1, 2]), x: 500, y: 1180, w: 940, h: one ? 330 : 400 }),
    () => ({ font: 1, x: pick([140, 860]), y: 700, w: 1280, h: 220, r: -1.5708 }), () => ({ font: pick([0, 1]), x: 480, y: 170, w: 860, h: 140, n: 7, dx: 12, dy: 165 }),
    () => ({ font: pick([2, 4]), x: 500, y: 700, w: 900, h: 260, r: -.16 }), () => ({ font: 5, x: 600, y: 1240, w: Math.min(860, natural(text.split('\n')[0], 5, 110)), h: 110 * text.split('\n').length, r: -.07, raw: true }),
  ];
  let i; do i = Math.floor(Math.random() * lays.length); while (i === lastLay || (i === 3 && !one)); lastLay = i;
  const { raw, ...l } = lays[i]();
  return { t: 'w', ink: color, r: 0, ...l, text: raw ? text : t };
}
function layPhoto(o) {
  const q = o.q, lays = [[500, 700, 1060], [540, 860, 860], [330, 420, 600], [690, 960, 560], [500, 500, 940]]; let i; do i = Math.floor(Math.random() * lays.length); while (i === lastLay); lastLay = i;
  const [x, y, w] = lays[i], wide = i ? w : Math.max(w, 1440 / q);
  return { ...o, x, y, w: wide, h: wide * q, r: i ? (Math.random() - .5) * .16 : 0, inks: pick([[db.me, 'k'], [db.me], ['k'], [db.me, 'k']]) };
}
function openPanel(title, html) { $('#note').hidden = true; const from = document.activeElement; $('#panel').innerHTML = `<div class="box"><div class="bar"><b>${title}</b><button data-close>Закрыть</button></div>${html}</div>`; $('#panel').hidden = false; $('[data-close]').onclick = shut; shut.from = from; }
function shut() { $('#panel').hidden = true; $('#panel').innerHTML = ''; shut.from?.isConnected && shut.from.focus(); }
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#panel').hidden) shut(); else $('#show')?.remove(); } });
$('#panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') shut(); });

function askWord(then) {
  openPanel('Слово', '<textarea id="words" maxlength="90" placeholder="Что первое пришло" aria-label="Слово или фраза"></textarea><div class="line"><button class="go" id="print" disabled>Напечатать</button></div>');
  const t = $('#words'), go = $('#print'); t.oninput = () => { go.disabled = !t.value.trim(); }; t.focus();
  go.onclick = () => { const text = t.value.trim(); shut(); then?.(); held = layWord(text); tools(); paint(); };
}
const file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', id: 'photo', tabIndex: -1 }); file.setAttribute('aria-label', 'Фото'); app.append(file);
let photoThen = null; function askPhoto(then) { photoThen = then; file.click(); }
file.onchange = async () => {
  const f = file.files[0]; file.value = ''; if (!f) return; const url = URL.createObjectURL(f), im = new Image();
  try {
    im.src = url; await im.decode(); const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), c = Object.assign(document.createElement('canvas'), { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const src = c.toDataURL('image/jpeg', .7); await image(src).ready;
    photoThen?.(); held = layPhoto({ t: 'f', src, q: c.height / c.width }); tools(); paint();
  } catch { say('Это фото не открылось. Попробуй другое'); } finally { URL.revokeObjectURL(url); }
};

function start() {
  let pair = pick(PAIRS);
  openPanel('Бросить начало', `<div class="pairs" role="group" aria-label="Две краски листа">${PAIRS.map(([p, a, b], i) => `<button data-i="${i}" aria-label="Пара красок ${i + 1}" aria-pressed="${PAIRS[i] === pair}" style="background:${p}"><i style="background:${a}"></i><i style="background:${b}"></i></button>`).join('')}</div>
    <div class="three"><button class="go" data-go="photo">Фото</button><button class="go" data-go="word">Слово</button><button class="go" data-go="draw">Каракули</button></div><small>Не надо доделывать. Кинь кусок, остальное сложится за семь ходов.</small>`);
  $('.pairs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pair = PAIRS[b.dataset.i]; for (const q of $('.pairs').children) q.setAttribute('aria-pressed', q === b); };
  const make = () => { const s = { id: uid(), paper: pair[0], inks: db.me === 'a' ? { a: pair[1], b: pair[2] } : { a: pair[2], b: pair[1] }, start: db.me, moves: [] }; db.sheets.unshift(s); sheet = s; save(); begin(); };
  $('.three').onclick = (e) => { const g = e.target.closest('button')?.dataset.go; if (!g) return; if (g === 'photo') askPhoto(() => { if (!$('#panel').hidden) shut(); make(); }); else if (g === 'word') askWord(make); else { shut(); make(); } };
}

// ---------- Пальцы ----------

const fingers = new Map(); let act = null, dripping = 0;
const at = (e) => { const b = desk.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / view.k, (e.clientY - b.top - view.y) / view.k]; };
const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, r: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
function live(o) { // печатаем только новый кусок штриха
  const n = o.p.length / 2; if (o.t === 'm') { press.blit(); press.stamp(press.g, o); return; }
  press.l.setTransform(press.k, 0, 0, press.k, 0, 0); strokePart(press.l, sheet, o, n - 1, n); press.blit(); press.over(press.g, o.ink);
}
desk.addEventListener('pointerdown', (e) => {
  if (e.button || e.target.closest('button')) return;
  if (mode === 'now') { act = { kind: 'toss', x: e.clientX, y: e.clientY, id: e.pointerId }; desk.setPointerCapture(e.pointerId); return; }
  desk.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); const [x, y] = at(e);
  if (fingers.size === 2) { clearInterval(dripping); act = held ? { kind: 'twist', from: two(), was: held } : { kind: 'zoom', from: two(), was: { ...view } }; paint(); return; }
  if (fingers.size > 2) return;
  if (held) { act = { kind: 'drag', x, y, was: held }; return; }
  const p = [Math.round(x), Math.round(y)], o = kind === 'shift' ? { t: 'm', p } : { t: 's', tool, ink: tool === 'white' ? 'p' : ink, p, seed: Math.floor(Math.random() * 999) + 1 };
  act = { kind: 'draw', o, still: 0, add(nx, ny) { p.push(Math.round(nx), Math.round(ny)); if (o.t !== 'm') live(o); } };
  press.clearLayer(); if (o.t !== 'm') act.add(x + 1, y);
  if (tool === 'spray' && o.t === 's') dripping = setInterval(() => { const n = p.length; if (!act?.add) return; if (act.still++ > 7 && (o.drips?.length ?? 0) < 14) (o.drips ??= []).push([n / 2, (noise(o.seed, n) - .5) * 50, 50 + act.still * 10 * noise(o.seed, n + 3), 4 + noise(o.seed, n + 5) * 6]); act.add(p[n - 2], p[n - 1]); }, 60);
});
desk.addEventListener('pointermove', (e) => {
  if (act?.kind === 'toss' && e.pointerId === act.id) { act.dx = e.clientX - act.x; place(paper, view.k, view.x + act.dx, view.y, view.r + act.dx * .04); return; }
  if (!fingers.has(e.pointerId) || !act) return; fingers.set(e.pointerId, e);
  if (act.kind === 'draw') { act.still = 0; const list = e.getCoalescedEvents?.() ?? []; for (const m of list.length ? list : [e]) { const [x, y] = at(m), p = act.o.p, n = p.length; if (Math.hypot(x - p[n - 2], y - p[n - 1]) > 4) act.add(x, y); } if (act.o.t === 'm') requestAnimationFrame(() => act?.o && live(act.o)); }
  else if (act.kind === 'drag') { const [x, y] = at(e); held = { ...held, x: Math.round(act.was.x + x - act.x), y: Math.round(act.was.y + y - act.y) }; later(); }
  else if (fingers.size === 2) { const q = two(), f = act.from, w = act.was;
    if (act.kind === 'zoom') { const b = desk.getBoundingClientRect(), k = clamp(w.k * q.d / f.d, view.fit, view.fit * 5), cx = f.x - b.left, cy = f.y - b.top; view.k = k; view.x = cx - (cx - w.x) * k / w.k + q.x - f.x; view.y = cy - (cy - w.y) * k / w.k + q.y - f.y; settle(); look(); }
    else { const k = clamp(q.d / f.d, 60 / Math.min(w.w, w.h), 6); held = { ...w, w: w.w * k, h: w.h * k, dx: (w.dx ?? 0) * k, dy: (w.dy ?? 0) * k, r: (w.r ?? 0) + q.r - f.r, x: w.x + (q.x - f.x) / view.k, y: w.y + (q.y - f.y) / view.k }; later(); } }
});
function lift(e) {
  if (act?.kind === 'toss') { const dx = act.dx ?? 0; act = null; if (dx < -90 && $('#skip')) { view.x += dx; look(); $('#skip').click(); } else if (Math.abs(dx) > 4) look(); return; }
  if (!fingers.delete(e.pointerId)) return; clearInterval(dripping); const a = act; if (fingers.size) { act = { kind: 'none' }; return; } act = null;
  if (a?.kind === 'draw') { if (e.type === 'pointercancel' || a.o.p.length < 4) paint(); else add(a.o); }
}
desk.addEventListener('pointerup', lift); desk.addEventListener('pointercancel', lift);

// ---------- Звук: краска поверх волны глушит, замазка вырезает ----------

const audio = { ctx: null, nodes: null, load: null };
function loadBeat() {
  audio.load ??= (async () => {
    const r = await fetch('snd/beat.wav'); if (!r.ok) throw new Error('beat');
    const dry = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await r.arrayBuffer()), n = dry.length, off = new OfflineAudioContext(1, n * 2, 24000), src = off.createBufferSource(), low = off.createBiquadFilter(), out = off.createGain();
    src.buffer = dry; src.loop = true; low.type = 'lowpass'; low.frequency.value = 280; low.Q.value = 1.2; out.gain.value = 1.7; src.connect(low).connect(out).connect(off.destination); src.start();
    const far = new AudioBuffer({ length: n, sampleRate: 24000 }); far.copyToChannel((await off.startRendering()).getChannelData(0).slice(n), 0);
    const c = dry.getChannelData(0), s = n / 56, m = Array.from({ length: 56 }, (_, i) => { let q = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j++) q += c[j] ** 2; return Math.sqrt(q / s); }), hi = Math.max(...m), lo = Math.min(...m);
    press.wave = under.wave = m.map((v) => .16 + .84 * ((v - lo) / (hi - lo || 1)) ** 1.3); press.forget(); under.forget(); return { dry, far };
  })(); audio.load.catch(() => { audio.load = null; }); return audio.load;
}
const tune = () => { const list = sheet ? [...ops(sheet), ...draft] : [], i = list.findIndex((o) => o.t === 'z'); return i < 0 ? null : [list[i], list.slice(i + 1)]; };
function covered() {
  const map = Array(56).fill(0), t = tune(); if (!t) return map; const [o, rest] = t;
  for (const k of rest) if (k.t === 's') for (let i = 0; i < k.p.length; i += 2) { const x = (k.p[i] - o.x) / o.w + .5, y = Math.abs(k.p[i + 1] - o.y) / o.h; if (x >= 0 && x < 1 && y < .5) map[Math.floor(x * 56)] = k.ink === 'p' ? 2 : 1; }
    else if (k.t === 'c') for (let i = 0; i < 56; i++) if (Math.abs(o.x + (i / 56 - .5) * o.w - k.x) < k.w / 2 && !map[i]) map[i] = 1;
  return map;
}
const face = (on) => { listen.setAttribute('aria-label', on ? 'Остановить звук' : 'Слушать'); listen.innerHTML = icon(on ? '<path d="M7 7h10v10H7z"/>' : '<path d="M8 5l11 7-11 7z"/>'); };
face(false);
function putListen() { const t = tune(); listen.hidden = !t || !!held; if (t) { listen.style.left = `${view.x + 130 * view.k - 27}px`; listen.style.top = `${view.y + t[0].y * view.k - 27}px`; } }
function stopSound() { if (audio.nodes) for (const k of ['dry', 'far']) audio.nodes[k].src.stop(); audio.nodes = null; }
listen.onclick = async () => {
  if (audio.nodes) return stopSound();
  try {
    audio.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* старый iOS */ }
    const awake = audio.ctx.resume(), buf = await loadBeat(); await awake; const t = audio.ctx.currentTime + .03, n = { t, len: buf.dry.duration };
    for (const k of ['dry', 'far']) { const src = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); src.buffer = buf[k]; src.loop = true; g.gain.value = 0; src.connect(g).connect(audio.ctx.destination); src.start(t); n[k] = { src, g }; }
    audio.nodes = n; face(true); if (mode === 'move') say('Закрась кусок, и он зазвучит глухо. Замажь, и он пропадёт');
    const frame = () => {
      const q = tune(); if (audio.nodes !== n || !q) { if (audio.nodes === n) stopSound(); face(false); paint(); return; }
      const time = audio.ctx.currentTime, p = Math.max(0, time - n.t) % n.len / n.len, c = covered()[Math.floor(p * 56)];
      n.dry.g.gain.setTargetAtTime(c ? 0 : 1, time, .008); n.far.g.gain.setTargetAtTime(c === 1 ? 1 : 0, time, .008);
      if (act?.kind !== 'draw' && limit === Infinity) { paint(); const g = press.g; g.setTransform(press.k, 0, 0, press.k, 0, 0); g.fillStyle = '#17130f'; g.fillRect(q[0].x + (p - .5) * q[0].w - 4, q[0].y - q[0].h / 2 - 20, 9, q[0].h + 40); }
      requestAnimationFrame(frame);
    }; frame();
  } catch { say('Звук не загрузился. Нажми ещё раз'); }
};

// ---------- Стена: доделанное видно всегда, недоделанное не попрекает ----------

const thumbs = new Map(); let small = null;
function thumb(s) { if (!thumbs.has(s.id)) { small ??= new Press(document.createElement('canvas'), .55); small.wave = press.wave; small.show(s, ops(s)); const c = Object.assign(document.createElement('canvas'), { width: small.c.width, height: small.c.height }); c.getContext('2d').drawImage(small.c, 0, 0); thumbs.set(s.id, c); } return thumbs.get(s.id); }
function wall(fresh) {
  $('#note').hidden = true;
  cancelAnimationFrame(anim); stopSound(); const el = $('#wall'), done = db.sheets.filter((s) => s.done), w = app.clientWidth; table.hidden = true; el.hidden = false; el.innerHTML = '<div id="paste"></div><div class="back"><button class="go" id="home">К листам</button></div>';
  const box = $('#paste'), slots = [[-.04, 0, .62, -2.2], [.5, .1, .56, 2.4], [-.06, .76, .55, 1.6], [.43, .8, .63, -1.4], [.02, 1.47, .5, -3], [.48, 1.62, .56, 1.8]], period = 2.32; let deep = 0;
  done.forEach((s, i) => { const [x, y, k, r] = slots[i % 6], at = (Math.floor(i / 6) * period + y) * w, b = document.createElement('button'); b.setAttribute('aria-label', `Лист ${i + 1}`); b.style.cssText = `left:${x * w}px;top:${at}px;width:${k * w}px;transform:rotate(${r}deg);z-index:${[1, 3, 4, 2, 6, 5][i % 6]}`; b.append(thumb(s)); b.onclick = () => show(s); box.append(b); deep = Math.max(deep, at + k * w * 1.4);
    if (s.id === fresh && !calm) { b.style.zIndex = 9; b.animate([{ transform: `translateY(-120px) rotate(${r + 14}deg) scale(1.7)`, opacity: 0 }, { transform: `rotate(${r}deg) scale(.97)`, opacity: 1, offset: .75 }, { transform: `rotate(${r}deg)` }], { duration: 460, easing: 'cubic-bezier(.3,0,.2,1)' }); } });
  box.style.height = `${deep + 20}px`; if (!done.length) box.innerHTML = '<p style="padding:40px 16px;font-size:18px">Сюда сами попадут листы, которые дошли до седьмого хода.</p>';
  el.scrollTop = 0; $('#home').onclick = () => now();
}
/** Готовый лист печатается заново на глазах: это и есть ролик, которым хочется поделиться. */
function show(s) {
  const el = Object.assign(document.createElement('div'), { id: 'show' }); el.innerHTML = '<div><canvas role="img" aria-label="Готовый лист"></canvas></div><footer><button class="soft" id="shut">Закрыть</button><button class="go" id="again">Как это было</button></footer>'; $('#wall').append(el);
  const p = new Press($('canvas', el), 1.2); p.wave = press.wave; const all = ops(s), end = length(all);
  const run = () => { const t0 = performance.now(), ms = clamp(end * 12, 2400, 6500); const step = (t) => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / ms); p.show(s, all, k < 1 ? end * k : Infinity); if (k < 1) run.f = requestAnimationFrame(step); }; cancelAnimationFrame(run.f); run.f = requestAnimationFrame(step); };
  if (calm) p.show(s, all); else run(); $('#shut').onclick = () => el.remove(); $('#again').onclick = run; $('#again').focus();
}

// ---------- Начало ----------

dress('#ff4b2b');
const soon = (p, ms) => Promise.race([Promise.all(p), new Promise((r) => setTimeout(r, ms))]);
const first = !localStorage.getItem(KEY);
await soon([...FONTS.map((_, i) => document.fonts.load(fontOf(i, 40), 'Яжх').catch(() => {})), loadBeat().catch(() => {}), ...db.sheets.flatMap(ops).concat(db.draft?.ops ?? []).filter((o) => o.src).map((o) => image(o.src).ready)], 4000);
now(); if (first) { save(); setTimeout(() => mode === 'now' && sheet && !table.hidden && $('#panel').hidden && say('Добавь что угодно за минуту и отдай обратно'), 3200); }
document.fonts.ready.then(() => { press.forget(); under.forget(); if (limit === Infinity) paint(); });
