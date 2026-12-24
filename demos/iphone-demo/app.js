import { FONTS, Press, fontOf, image } from './print.js';
import { SKINS, art } from './art.js';

const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const screen = $('#screen'), over = $('#over'), tabs = $('#tabs');
const icon = (d, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = { back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>', play: '<path fill="currentColor" d="M8 5l11 7-11 7z"/>', stop: '<path fill="currentColor" d="M7 7h10v10H7z"/>', plus: '<path d="M12 5v14M5 12h14"/>', skin: '', save: '<path d="M6 4h12v16l-6-4-6 4z"/>', feed: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M4 14l5-4 4 3 3-2 4 3"/>', hill: '<circle cx="8" cy="9" r="3.200"/><circle cx="17" cy="10" r="2.600"/><path d="M2 20c.500-7 11.500-7 12 0M15 15c4-.500 6.500 1.500 7 5"/>', chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-9 15-9 16 0"/>' };

// ---------- Люди. Микита и Матвей настоящие, остальные придуманы для демо ----------

const PEOPLE = {
  matvey: { name: 'Матвей', color: '#ff8a1c', can: 'моушн, 3D, реклама', seeks: 'биты, люди для съёмки' },
  mykyta: { name: 'Микита', color: '#1f8dff', can: 'биты, шитьё, фото', seeks: 'моушн, свет' },
  anya: { name: 'Аня', color: '#ff4fb0', can: 'сценарии', seeks: 'режиссёр' }, lev: { name: 'Лев', color: '#5bbf1a', can: 'свет, камера', seeks: 'съёмки' }, ira: { name: 'Ира', color: '#9a62ff', can: 'иллюстрация', seeks: 'анимация' },
};
let gid = 0;
/** Глянцевый человечек. Лица нет специально: узнают по цвету и по работам. */
function buddy(id, size = 44) {
  const c = PEOPLE[id].color, g = `b${gid++}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="${g}" cx=".5" cy=".95" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".42" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></radialGradient><linearGradient id="${g}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs>
  <path d="M6 61c0-17 10-25 26-25s26 8 26 25c0 2-52 2-52 0z" fill="url(#${g})" stroke="#0003"/><path d="M12 50c3-8 10-11 20-11s17 3 20 11c-10-5-30-5-40 0z" fill="url(#${g}h)"/><circle cx="32" cy="19" r="16" fill="url(#${g})" stroke="#0003"/><ellipse cx="32" cy="12" rx="11" ry="7.5" fill="url(#${g}h)"/></svg>`;
}

// ---------- Иконки: маленькие настоящие предметы, а не линии ----------

const REAL = {
  feed: '<defs><linearGradient id="r1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8dff"/><stop offset=".55" stop-color="#bfe8ff"/><stop offset=".56" stop-color="#58b822"/><stop offset="1" stop-color="#236b05"/></linearGradient><linearGradient id="r1g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs><rect x="9" y="4" width="26" height="30" rx="2" fill="#cfcac0" transform="rotate(9 22 19)"/><g transform="rotate(-5 20 20)"><rect x="5" y="5" width="28" height="32" rx="2" fill="#fffef9"/><rect x="8" y="8" width="22" height="21" fill="url(#r1)"/><circle cx="24" cy="13" r="3" fill="#fff6a8"/><path d="M8 8h17L8 27z" fill="url(#r1g)"/><path d="M11 33c3-2 5 1 8-.5s5 0 7-1" stroke="#ff2b9d" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>',
  chats: '<defs><radialGradient id="r2" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#eaffd0"/><stop offset=".5" stop-color="#5fd62a"/><stop offset="1" stop-color="#1f8f0c"/></radialGradient><linearGradient id="r2g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs><path d="M20 4c10 0 17 6 17 13.500S30 31 20 31c-1.500 0-3-.1-4.400-.4C13 33.500 9 36 5.500 36c2-2.200 3-5 3-7.600C5 26 3 22 3 17.500 3 10 10 4 20 4z" fill="url(#r2)" stroke="#126604"/><path d="M20 6c8 0 13.500 4 14 9-4 3-24 3-28 0 .5-5 6-9 14-9z" fill="url(#r2g)"/><path d="M11 21c3-3 4 3 7 0s4 3 7 0 3 1 4 0" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round"/>',
};
const real = (k) => `<svg viewBox="0 0 40 40" aria-hidden="true">${REAL[k]}</svg>`;
const pair = () => `<svg viewBox="0 0 40 40" aria-hidden="true"><svg x="15" y="2" width="25" height="27">${buddy('ira', 26)}</svg><svg x="0" y="9" width="31" height="31">${buddy('mykyta', 31)}</svg></svg>`;

// ---------- Работы лежат предметами: каждая в своём виде ----------

const COLLAR = '<svg class="marks" viewBox="0 0 270 400" aria-hidden="true"><path pathLength="1" stroke="#ff2b9d" stroke-width="7" d="M92 30c-32 22-30 78 14 84 46 6 74-32 58-66-14-30-58-34-84-8"/><path pathLength="1" stroke="#ff2b9d" stroke-width="7" d="M196 34c4-20 34-18 32 3-2 15-18 14-18 30M210 84l.5.5"/></svg>';
const WORKS = {
  beat: { by: 'mykyta', kind: 'sound', title: 'Гнилушки', html: () => `<div class="cd"><div class="disc"><div class="label"><span>гнилушки</span></div></div><div class="case"><b>гнилушки</b></div></div>` },
  jacket: { by: 'mykyta', kind: 'image', title: 'Пиджак', html: () => `<div class="wear"><img src="img/jacket-cut.webp" alt="Светлый пиджак с тёмной вставкой и бумажным воротником">${COLLAR}</div>`, steps: [['Рисунок', 'img/sketch.jpg'], ['Примерка', 'img/jacket.jpg'], ['Деталь', 'img/jacket2.jpg']] },
  moth: { by: 'mykyta', kind: 'image', title: 'Соседи', html: () => '<div class="print"><img src="img/moth.jpg" alt="Бабочка и пчела на одном цветке"><em>соседи</em></div>', steps: [['Кадр', 'img/moth.jpg']] },
  dog: { by: 'mykyta', kind: 'image', title: 'Прогулка', html: () => '<div class="print"><img src="img/dog.jpg" alt="Собака бежит по лесной дороге"><em>прогулка</em></div>', steps: [['Кадр', 'img/dog.jpg']] },
};
/** То, чем занят сейчас, решает порядок и причину показа. Досмотр и лайки не решают ничего. */
const FOCUS = {
  motion: ['делаю моушн', [0, 2, 1, 3, 4], { 0: 'Ты делаешь моушн, ему нужен моушн', 2: 'Двенадцать секунд, как раз твоё' }],
  sew: ['шью', [1, 4, 3, 0, 2], { 1: 'Ты шьёшь, ему нужен взгляд' }],
  film: ['снимаю кино', [2, 3, 0, 4, 1], { 2: 'Ты снимаешь, ей нужен тот, кто снимет', 3: 'Свет в четыре часа дня' }],
  rest: ['просто смотрю', [3, 0, 4, 2, 1], { 0: 'Можно просто послушать' }],
};
const FEED = [
  { work: 'beat', by: 'mykyta', why: 'Ты делаешь моушн, ему нужен моушн', text: 'Ищу того, кто заставит это шевелиться', act: 'Я сделаю', run: () => talk('Привет. Послушал «Гнилушки», хочу сделать под них моушн') },
  { work: 'jacket', by: 'mykyta', why: 'Нужен взгляд', text: 'Воротник пока бумажный. Оставить таким острым?', act: 'Показать маркером', run: () => openWork('jacket', 1) },
  { idea: 'Кино на 12 секунд, в котором никто так и не дошёл до двери', by: 'anya', why: 'Отдаёт идею', text: 'Мне снимать не на что. Забирай, только покажи, что вышло', act: 'Забрать идею', run: take },
  { work: 'moth', by: 'mykyta', why: 'Просто смотри', text: 'Двое на одном цветке, и никто не подвинулся', act: 'Подойти ближе', run: () => openWork('moth', 0) },
  { pad: 'Том Сойер не просил красить забор. Он сделал вид, что это не каждому доверят.', by: 'ira', why: 'Приём из книги, глава 2', text: 'Попробуй на своём: где у тебя просьба, сделай привилегию', act: 'Попробовать', run: () => make('idea', 'Не каждому доверят ') },
];

// ---------- Память ----------

const KEY = 'ryadom-social-1';
const db = Object.assign({ mine: [], chat: [{ by: 'mykyta', text: 'Если зацепит, бери любой кусок. Стемы скину' }], beside: 0, saved: [], focus: 'motion', skin: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { say('Память телефона заполнена, это не сохранится'); } };
function say(text) { const n = $('#note'); n.textContent = text; n.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { n.hidden = true; }, 4600); }

// ---------- Звук ----------

const audio = new Audio('snd/beat.wav'); audio.loop = true;
const hear = () => document.querySelectorAll('[data-play]').forEach((b) => { const on = !audio.paused; b.classList.toggle('playing', on); b.setAttribute('aria-label', on ? 'Остановить' : 'Слушать'); if (b.classList.contains('ico')) b.innerHTML = icon(on ? I.stop : I.play); $('.cd', b)?.classList.toggle('on', on); });
audio.addEventListener('play', hear); audio.addEventListener('pause', hear);
const toggle = () => (audio.paused ? audio.play().catch(() => say('Звук не загрузился. Нажми ещё раз')) : audio.pause());

// ---------- Подложка печатается прямо на телефоне ----------

const app = $('#app'), press = new Press(document.createElement('canvas'), .78);
const printed = new Map(); // уже отпечатанное в текущем виде
function lay(canvas, name) {
  const key = `${name}|${db.skin}`; if (canvas.dataset.key === key) return; canvas.dataset.key = key;
  if (!printed.has(key)) { if (printed.size > 9) printed.delete(printed.keys().next().value); const s = art(name, db.skin); press.forget(); press.show(s, s.ops); const c = Object.assign(document.createElement('canvas'), { width: press.c.width, height: press.c.height }); c.getContext('2d').drawImage(press.c, 0, 0); printed.set(key, c); }
  const from = printed.get(key); canvas.width = from.width; canvas.height = from.height; canvas.getContext('2d').drawImage(from, 0, 0);
}
const sky = (name) => lay($('#sky'), name);
const dress = () => { app.dataset.skin = SKINS[db.skin].id; };

function feed() {
  const [doing, order, because] = FOCUS[db.focus];
  screen.innerHTML = `<div class="now"><button class="glass" id="focus">Сейчас: <b>${doing}</b></button><button id="skin" aria-label="Сменить вид">Вид ${db.skin + 1}: ${SKINS[db.skin].name}</button></div><div class="feed" tabindex="0" aria-label="Лента">${order.map((i) => [FEED[i], i]).map(([p, i]) => `<article class="post"><canvas class="bg" data-art="${['beat', 'jacket', 'idea', 'moth', 'pad'][i]}" aria-hidden="true"></canvas><div class="stage">${p.work ? `<button data-open="${p.work}" ${WORKS[p.work].kind === 'sound' ? 'data-play' : ''} aria-label="${WORKS[p.work].kind === 'sound' ? 'Слушать' : `Открыть: ${WORKS[p.work].title}`}">${WORKS[p.work].html()}</button>` : p.idea ? `<div class="bubble">${p.idea}</div>` : `<div class="pad">${p.pad}</div>`}</div>
    <div class="plate glass"><div class="by"><button data-who="${p.by}">${buddy(p.by)}${PEOPLE[p.by].name}</button><span>${because[i] ?? p.why}</span></div><h2>${p.text}</h2><div class="row"><button class="gel" data-act="${i}">${p.act}</button><button class="clear ico" style="width:52px;height:52px" data-save="${i}" aria-label="Сохранить себе" aria-pressed="${db.saved.includes(i)}">${icon(I.save)}</button></div></div></article>`).join('')}
    <article class="post end"><canvas class="bg" data-art="end" aria-hidden="true"></canvas><h1 class="visually">На сегодня всё</h1><p class="glass">На сегодня всё. Завтра будут другие пять, а сейчас на поляне трое делают своё.</p><button class="gel" id="sit">Сесть рядом</button></article></div>`;
  const f = $('.feed'); const sheets = [...f.querySelectorAll('.bg')], fill = () => { const at = Math.round(f.scrollTop / Math.max(1, f.clientHeight)); for (const i of [at, at + 1, at - 1]) if (sheets[i]) lay(sheets[i], sheets[i].dataset.art); }; f.onscroll = fill; fill(); hear();
  $('#skin').onclick = () => { const at = f.scrollTop; db.skin = (db.skin + 1) % SKINS.length; printed.clear(); save(); dress(); feed(); const n = $('.feed'); n.style.scrollSnapType = 'none'; n.scrollTop = at; n.style.scrollSnapType = ''; $('#skin').focus({ preventScroll: true }); }; paintSaved();
  f.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.act) FEED[d.act].run(b); else if (d.open) (WORKS[d.open].kind === 'sound' ? toggle() : openWork(d.open, d.open === 'jacket' ? 1 : 0)); else if (d.who) person(d.who);
    else if (d.save) { const i = Number(d.save), on = db.saved.includes(i); db.saved = on ? db.saved.filter((q) => q !== i) : [...db.saved, i]; save(); paintSaved(); if (!on) say('Лежит у тебя в «Я». Напоминать не будем'); }
    else if (b.id === 'sit') go('near'); };
  $('#focus').onclick = () => {
    open(`<div class="full tint"><div class="make glass" style="margin:auto 0"><div class="bar"><h2>Чем занят сейчас?</h2><button class="ico clear" data-close aria-label="Закрыть">${icon(I.close)}</button></div><div style="display:grid;gap:8px">${Object.entries(FOCUS).map(([k, [n]]) => `<button class="${k === db.focus ? 'gel' : 'clear'}" data-f="${k}">${n}</button>`).join('')}</div><small style="margin:14px 2px 2px">Лента собирается под это. Сколько ты смотришь и что лайкаешь, на неё не влияет.</small></div></div>`);
    over.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { db.focus = b.dataset.f; save(); from = null; shut(); feed(); $('#focus').focus({ preventScroll: true }); }; });
  };
}
const paintSaved = () => screen.querySelectorAll('[data-save]').forEach((b) => { const on = db.saved.includes(Number(b.dataset.save)); b.setAttribute('aria-pressed', on); $('path', b).setAttribute('fill', on ? 'currentColor' : 'none'); });
function take(b) { const s = $('.bubble', b.closest('.post')); if (!s || s.classList.contains('pop')) return; s.classList.add('pop'); b.disabled = true; b.textContent = 'Теперь твоя'; db.mine.unshift({ kind: 'idea', text: FEED[2].idea, from: 'anya' }); save(); setTimeout(() => say('Идея у тебя в «Я». Аня узнает, когда покажешь результат'), 350); }

// ---------- Рядом: молча делать своё и встречаться вживую ----------

function near() {
  sky('near'); const folk = [['ira', 64, 68, 'рисует'], ['lev', 21, 78, 'собирает свет'], ['mykyta', 83, 92, 'шьёт']];
  screen.innerHTML = `<div class="page"><h1 class="chip">Рядом</h1><div class="meadow">${folk.map(([id, x, y, t]) => `<button data-who="${id}" style="left:${x}%;top:${y}%"><small>${t}</small>${buddy(id, 74)}</button>`).join('')}${db.beside ? `<div style="left:47%;top:98%"><small>ты, до ${new Date(db.beside).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}</small>${buddy('matvey', 84)}</div>` : ''}</div>
    <div class="glass"><h2 style="font-size:21px">${db.beside ? 'Ты на поляне' : 'Сесть рядом и делать своё'}</h2><p style="margin:6px 0 12px;color:var(--soft)">${db.beside ? 'Никто не пишет и не ждёт отчёта. Можно встать в любой момент.' : '25 минут рядом с другими. Молча, без камеры и отчётов.'}</p><button class="${db.beside ? 'clear' : 'gel'}" id="sit" style="width:100%">${db.beside ? 'Встать' : 'Сесть'}</button></div>
    <div class="glass"><h2 style="font-size:21px;margin-bottom:12px">Встретиться вживую</h2>${[['сб', 26, 'Съёмка на крыше', 'Киев, 14:00. Нужен человек со светом'], ['вс', 27, 'Шьём и слушаем', 'Киев, 16:00. Приноси недоделанное']].map(([d, n, t, s]) => `<button class="tick"><span class="date" style="color:var(--ink);font-size:32px"><i>${d}</i>${n}</span><div><b>${t}</b><span>${s}</span></div></button>`).join('')}</div></div>`;
  $('#sit').onclick = () => { db.beside = db.beside ? 0 : Date.now() + 25 * 60000; save(); near(); };
  screen.querySelectorAll('[data-who]').forEach((b) => { b.onclick = () => person(b.dataset.who); });
  screen.querySelectorAll('.tick').forEach((b) => { b.onclick = () => say('В демо встречи придуманы. В приложении здесь будет место и кто идёт'); });
}

// ---------- Человек: вместо числа подписчиков полка с работами ----------

function shelves(items) { let s = ''; for (let i = 0; i < items.length; i += 3) s += `<div class="shelf">${items.slice(i, i + 3).join('')}${'<span></span>'.repeat(Math.max(0, 3 - items.slice(i, i + 3).length))}</div>`; return s; }
const thing = (m, i) => `<button data-mine="${i}" aria-label="${m.kind === 'idea' ? 'Идея' : 'Работа'}">${m.src ? `<div class="print"><img src="${m.src}" alt=""><em>${esc((m.text || 'без слов').slice(0, 12))}</em></div>` : `<div class="bubble" style="font-size:12px;padding:12%">${esc(m.text.slice(0, 44))}</div>`}</button>`;
function person(id) {
  const p = PEOPLE[id], own = id === 'matvey', works = Object.entries(WORKS).filter(([, w]) => w.by === id), saved = db.saved.map((i) => FEED[i]);
  const body = `<div class="glass"><div class="me">${buddy(id, 78)}<div><h1>${p.name}</h1><p>${own ? 'Это ты' : id === 'mykyta' ? 'Киев' : 'Придуман для демо'}</p></div></div><div class="facts"><p><b>Умеет</b>${p.can}</p><p><b>Ищет</b>${p.seeks}</p></div>${own ? '' : '<button class="gel" id="write" style="width:100%;margin-top:14px">Написать</button>'}</div>
    ${works.length ? shelves(works.map(([k, w]) => `<button data-open="${k}" aria-label="${w.title}">${w.html().replace(COLLAR, '')}</button>`)) : own && db.mine.length ? shelves(db.mine.map(thing)) : `<div class="glass"><p>${own ? 'Полка пока пустая. Недоделанное тоже можно класть.' : 'Здесь будут работы.'}</p></div>`}
    ${own && saved.length ? `<div class="glass" style="margin-top:18px"><h2 style="font-size:20px;margin-bottom:8px">Сохранил себе</h2>${saved.map((s) => `<p style="padding:6px 0">${s.text}</p>`).join('')}</div>` : ''}
    <div class="glass" style="margin-top:18px"><h2 style="font-size:20px">Сделано вместе</h2><p style="color:var(--soft);margin-top:4px">Когда закончите общую работу, она встанет сюда у обоих, с двумя именами.</p></div>`;
  if (own) { sky('who:matvey'); screen.innerHTML = `<div class="page">${body}</div>`; } else { open(`<div class="full tint" style="padding:0"><div class="page" style="padding-bottom:24px"><div class="bar" style="margin-bottom:10px"><button class="ico glass" style="margin:0;padding:0;border-radius:50%" data-close aria-label="Назад">${icon(I.back)}</button></div>${body}</div></div>`, `who:${id}`); $('#write', over).onclick = () => (id === 'mykyta' ? talk() : say('Этот человек придуман для демо')); }
  const root = own ? screen : over; root.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => openWork(b.dataset.open, 0); });
  root.querySelectorAll('[data-mine]').forEach((b) => { b.onclick = () => { const m = db.mine[b.dataset.mine]; open(`<div class="full tint"><div class="bar on-sky"><button class="ico glass" data-close aria-label="Назад">${icon(I.back)}</button><h2>${m.from ? `Идея: ${PEOPLE[m.from].name}` : 'Твоё'}</h2></div><div class="stage">${m.src ? `<div class="print"><img src="${m.src}" alt=""><em>${esc(m.text)}</em></div>` : `<div class="bubble">${esc(m.text)}</div>`}</div><button class="clear glass" id="drop">Убрать с полки</button></div>`); $('#drop').onclick = () => { db.mine.splice(b.dataset.mine, 1); save(); shut(); go('me'); }; }; });
}

// ---------- Поверх экрана ----------

let from = null;
function open(html, name = 'calm') { $('#note').hidden = true; from ??= document.activeElement; over.innerHTML = html; tabs.hidden = true; const bg = Object.assign(document.createElement('canvas'), { className: 'bg' }); bg.setAttribute('aria-hidden', 'true'); $('.full', over).prepend(bg); lay(bg, name); const c = $('[data-close]', over); if (c) { c.onclick = shut; c.focus({ preventScroll: true }); } }
function shut() { over.innerHTML = ''; tabs.hidden = false; from?.isConnected && from.focus({ preventScroll: true }); from = null; hear(); }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && over.innerHTML) shut(); });

/** Работа: путь от рисунка к вещи и маркер по стеклу поверх. */
function openWork(id, step) {
  const w = WORKS[id]; if (w.kind === 'sound') return openSound();
  open(`<div class="full tint"><div class="bar on-sky"><button class="ico glass" style="color:var(--ink);text-shadow:none" data-close aria-label="Назад">${icon(I.back)}</button><h2>${w.title}, ${PEOPLE[w.by].name}</h2></div>
    <div class="pane">${w.steps.map(([n, src], i) => `<img src="${src}" alt="${w.title}: ${n}" class="${i === step ? 'on' : ''}">`).join('')}<canvas aria-label="Стекло, по которому можно рисовать"></canvas></div>
    ${w.steps.length > 1 ? `<div class="steps glass" role="group" aria-label="Путь работы">${w.steps.map(([n], i) => `<button data-step="${i}" aria-pressed="${i === step}">${n}</button>`).join('')}</div>` : ''}
    <div class="pens">${['#ff2b9d', '#c9ff1f', '#ffffff'].map((c, i) => `<button class="pen" data-c="${c}" style="--c:${c}" aria-label="${['Розовый', 'Кислотный', 'Белый'][i]} маркер" aria-pressed="${!i}"></button>`).join('')}<button class="ico glass" id="undo" aria-label="Отменить">${icon(I.undo)}</button><button class="gel" id="send" disabled>Отправить</button></div></div>`);
  const pane = $('.pane', over), c = $('canvas', pane), g = c.getContext('2d'), k = Math.min(3, devicePixelRatio || 1); let lines = [], color = '#ff2b9d', live = null;
  const draw = (q = g, s = k) => { q.lineCap = q.lineJoin = 'round'; for (const l of lines) { q.strokeStyle = l.c; q.lineWidth = 7 * s; q.beginPath(); l.p.forEach(([x, y], i) => { const [a, b] = l.p[i - 1] ?? [x, y]; i ? q.quadraticCurveTo(a * s, b * s, (a + x) / 2 * s, (b + y) / 2 * s) : q.moveTo(x * s, y * s); }); const [x, y] = l.p.at(-1); q.lineTo(x * s, y * s); q.stroke(); } };
  const show = () => { if (!pane.isConnected) return; c.width = pane.clientWidth * k; c.height = pane.clientHeight * k; draw(); $('#send').disabled = !lines.length; };
  const eye = new ResizeObserver(() => (pane.isConnected ? show() : eye.disconnect())); eye.observe(pane);
  const at = (e) => { const b = pane.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); live = { c: color, p: [at(e)], step }; lines.push(live); show(); };
  c.onpointermove = (e) => { if (!live) return; for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) live.p.push(at(m)); show(); };
  c.onpointerup = c.onpointercancel = () => { live = null; };
  over.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => { step = Number(b.dataset.step); [...pane.querySelectorAll('img')].forEach((im, i) => im.classList.toggle('on', i === step)); over.querySelectorAll('[data-step]').forEach((q) => q.setAttribute('aria-pressed', q === b)); lines = []; show(); }; });
  over.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { color = b.dataset.c; over.querySelectorAll('[data-c]').forEach((q) => q.setAttribute('aria-pressed', q === b)); }; });
  $('#undo').onclick = () => { lines.pop(); show(); };
  $('#send').onclick = async () => {
    const im = pane.querySelectorAll('img')[step]; await im.decode().catch(() => {}); const W = pane.clientWidth, H = pane.clientHeight, s = 520 / W, o = Object.assign(document.createElement('canvas'), { width: 520, height: Math.round(H * s) }), q = o.getContext('2d'), z = Math.max(W / im.naturalWidth, H / im.naturalHeight) * s;
    q.drawImage(im, (o.width - im.naturalWidth * z) / 2, (o.height - im.naturalHeight * z) / 2, im.naturalWidth * z, im.naturalHeight * z); q.shadowColor = '#04264d66'; q.shadowOffsetX = 3; q.shadowOffsetY = 5; q.shadowBlur = 2; draw(q, s);
    db.chat.push({ by: 'matvey', img: o.toDataURL('image/jpeg', .74), text: w.title }); save(); talk();
  };
}
/** Звук: отзыв ставится на конкретную секунду. */
function openSound() {
  const bars = [65,57,66,60,63,63,66,75,72,73,27,70,63,76,66,69,67,67,67,67,74,40,62,65,79,69,84,69,68,90,67,62,66,68,68,59,73,69,69,67,57,65,55,16]; // громкость самого бита
  open(`<div class="full tint"><div class="bar on-sky"><button class="ico glass" style="color:var(--ink);text-shadow:none" data-close aria-label="Назад">${icon(I.back)}</button><h2>Гнилушки, Микита</h2><button class="ico glass" style="color:var(--ink)" data-play aria-label="Слушать">${icon(I.play)}</button></div><div class="stage"><button data-play aria-label="Слушать">${WORKS.beat.html()}</button></div>
    <div class="pane" style="flex:none;height:150px"><div class="wave">${bars.map((h) => `<i style="height:${h}%"></i>`).join('')}</div></div><div class="row"><button class="gel" id="here">Сказать про это место</button></div></div>`, 'beat');
  hear(); over.querySelectorAll('[data-play]').forEach((b) => { b.onclick = toggle; }); const list = [...over.querySelectorAll('.wave i')];
  const tick = () => { if (!list[0].isConnected) return; const p = audio.duration ? audio.currentTime / audio.duration : 0; list.forEach((e, i) => e.classList.toggle('was', i / list.length < p)); requestAnimationFrame(tick); }; tick();
  $('.wave').onclick = (e) => { const b = $('.wave').getBoundingClientRect(); if (audio.duration) audio.currentTime = clamp((e.clientX - b.left) / b.width, 0, .99) * audio.duration; };
  $('#here').onclick = () => talk(null, `На 0:${String(Math.floor(audio.currentTime)).padStart(2, '0')} `);
}

// ---------- Разговор вокруг работы ----------

function talk(text, draft = '') {
  if (text) { db.chat.push({ by: 'matvey', text }); save(); }
  const msg = (m) => `<div class="msg ${m.by === 'matvey' ? 'mine' : 'glass'}">${m.img ? `<img src="${m.img}" alt="Твой маркер поверх: ${esc(m.text)}">` : esc(m.text)}</div>`;
  open(`<div class="full tint"><div class="bar on-sky"><button class="ico glass" style="color:var(--ink);text-shadow:none" data-close aria-label="Назад">${icon(I.back)}</button>${buddy('mykyta', 40)}<h2>Микита</h2></div>
    <div class="pin glass"><i></i><div><b>Гнилушки</b><span>бит, о котором говорите</span></div><button class="ico clear" data-play aria-label="Слушать">${icon(I.play)}</button></div>
    <div class="talk" role="log" aria-label="Разговор">${db.chat.map(msg).join('')}</div><div class="quick">${['Вижу, думаю', 'Отвечу вечером', 'Сегодня нет сил, но мне нравится'].map((q) => `<button class="glass">${q}</button>`).join('')}</div>
    <form class="type"><input class="glass" id="line" autocomplete="off" maxlength="400" placeholder="Сообщение" aria-label="Сообщение"><button class="gel" aria-label="Отправить">${icon(I.send)}</button></form></div>`);
  hear(); const log = $('.talk'), line = $('#line'); log.scrollTop = 1e6; line.value = draft; if (draft) line.focus(); $('[data-play]', over).onclick = toggle;
  const push = (t) => { t = t.trim(); if (!t) return; db.chat.push({ by: 'matvey', text: t }); save(); log.insertAdjacentHTML('beforeend', msg(db.chat.at(-1))); log.scrollTop = 1e6; line.value = ''; };
  $('.type').onsubmit = (e) => { e.preventDefault(); push(line.value); }; $('.quick').onclick = (e) => { const b = e.target.closest('button'); if (b) push(b.textContent); };
}
function chats() { sky('calm'); const last = db.chat.at(-1); screen.innerHTML = `<div class="page"><h1 class="chip">Разговоры</h1><div class="glass"><button class="tick" id="one">${buddy('mykyta', 58)}<div><b>Микита</b><span>${last.img ? 'Ты ответил маркером' : esc(last.text.slice(0, 60))}</span></div></button></div><p class="chip" style="font:500 16px/1.3 var(--hand)">Разговор начинается с работы, а не с «привет»</p></div>`; $('#one').onclick = () => talk(); }

// ---------- Новое ----------

function make(kind = 'work', text = '') {
  let want = 0, src = null; const WANT = { work: ['Просто смотрите', 'Нужен взгляд', 'Ищу человека'], idea: ['Оставлю себе', 'Отдаю', 'Делаем вместе'] };
  const pic = { work: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 16l5-5 4 4 2-2 5 4"/>', idea: '<circle cx="12" cy="11" r="8"/><path d="M8 8c1-2 3-2.500 4-2.500"/>', meet: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>' };
  const view = () => {
    const kept = $('#words')?.value ?? text;
    open(`<div class="full tint"><div class="make glass"><div class="bar"><h2>Положить</h2><button class="ico clear" data-close aria-label="Закрыть">${icon(I.close)}</button></div><div class="kinds" role="group" aria-label="Что это">${[['work', 'Работа'], ['idea', 'Идея'], ['meet', 'Встреча']].map(([k, n]) => `<button data-k="${k}" aria-pressed="${k === kind}">${icon(pic[k], 34)}${n}</button>`).join('')}</div>
      ${src && kind === 'work' ? `<div class="shot"><img src="${src}" alt="Твоё фото"></div>` : ''}<textarea id="words" maxlength="180" aria-label="Пара слов" placeholder="${{ work: 'Пара слов, если хочется', idea: 'Как пришло, так и пиши', meet: 'Что делаем, где и кого не хватает' }[kind]}">${esc(kept)}</textarea>
      ${WANT[kind] ? `<div class="steps" role="group" aria-label="Чего хочешь">${WANT[kind].map((n, i) => `<button data-w="${i}" aria-pressed="${i === want}">${n}</button>`).join('')}</div>` : ''}<small>${kind === 'work' ? 'Можно недоделанное. В приложении работу точно увидят пять подходящих людей, даже если тебя ещё никто не знает.' : kind === 'idea' ? 'У кого-то есть руки, но нет идеи.' : 'В демо никого не позовёт, просто ляжет на полку.'}</small>
      <div class="row">${kind === 'work' ? `<label class="clear"><input type="file" id="file" accept="image/*">${src ? 'Другое фото' : 'Фото'}</label>` : ''}<button class="gel" id="done">Положить</button></div></div></div>`);
    const words = $('#words'), done = $('#done'), ready = () => { done.disabled = !(src && kind === 'work') && !words.value.trim(); }; words.oninput = ready; ready();
    over.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { kind = b.dataset.k; want = 0; view(); }; }); over.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { want = Number(b.dataset.w); over.querySelectorAll('[data-w]').forEach((q) => q.setAttribute('aria-pressed', q === b)); }; });
    if ($('#file')) $('#file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f), im = new Image(); try { im.src = url; await im.decode(); const k = Math.min(1, 800 / Math.max(im.naturalWidth, im.naturalHeight)), c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth * k, height: im.naturalHeight * k }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c.toDataURL('image/jpeg', .74); view(); } catch { say('Это фото не открылось. Попробуй другое'); } finally { URL.revokeObjectURL(url); } };
    done.onclick = () => { db.mine.unshift({ kind, text: words.value.trim(), src: kind === 'work' ? src : null, want }); save(); shut(); go('me'); say('Лежит на твоей полке'); };
  };
  view();
}

// ---------- Разделы ----------

const TABS = { feed: ['Лента', I.feed, feed], near: ['Рядом', I.hill, near], add: ['Положить', I.plus], chats: ['Разговоры', I.chat, chats], me: ['Я', I.me, () => person('matvey')] };
tabs.innerHTML = Object.entries(TABS).map(([k, [n, d]]) => (k === 'add' ? `<button class="gel" data-tab="add" aria-label="Положить">${icon(I.plus, 28)}</button>` : `<button data-tab="${k}">${k === 'near' ? pair() : k === 'me' ? buddy('matvey', 38) : real(k)}${n}</button>`)).join('');
function go(name) { if (name === 'add') return make(); $('#note').hidden = true; tabs.querySelectorAll('[data-tab]').forEach((b) => (b.dataset.tab === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); TABS[name][2](); }
tabs.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); };
if (db.beside && db.beside < Date.now()) { db.beside = 0; save(); }
dress();
await Promise.race([Promise.all([...FONTS.slice(0, 2).map((_, i) => document.fonts.load(fontOf(i, 40), 'Яж').catch(() => {})), ...['noon', 'clouds', 'day', 'dusk'].map((n) => image(`img/${n}.jpg`).ready)]), new Promise((r) => setTimeout(r, 4000))]);
go('feed');
if (!localStorage.getItem(KEY)) { save(); setTimeout(() => !over.innerHTML && say('Это демо глазами Матвея. Листай вниз'), 1200); }
