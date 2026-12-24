// Листы-примеры. Фото и бит настоящие, реплики обоих придуманы для демо.
import { natural } from './print.js';

const uid = () => Math.random().toString(36).slice(2, 10);
const path = (n, f) => { const p = []; for (let i = 0; i <= n; i++) { const [x, y] = f(i / n, i); p.push(Math.round(x), Math.round(y)); } return p; };
const lines = (...q) => path((q.length - 1) * 9, (t) => { const m = q.length - 1, k = Math.min(m - 1, Math.floor(t * m)), u = t * m - k, e = u * u * (3 - 2 * u); return [q[k][0] + (q[k + 1][0] - q[k][0]) * e, q[k][1] + (q[k + 1][1] - q[k][1]) * e]; });
const ring = (x, y, rx, ry, turns = 2.1, n = 90) => path(n, (t) => { const a = t * 6.283 * turns - 1.8, k = 1 + t * .1; return [x + Math.cos(a) * rx * k + Math.sin(t * 9) * 8, y + Math.sin(a) * ry * k]; });
const st = (tool, ink, p, o) => ({ t: 's', tool, ink, p, seed: p.length + p[0], ...o });
const ph = (src, inks, x, y, w, h, r = 0) => ({ t: 'f', src: `img/${src}.jpg`, inks, x, y, w, h, r });
const wd = (text, font, ink, x, y, w, h, o) => ({ t: 'w', text, font, ink, x, y, w: w || natural(text, font, h), h, ...o });
const co = (ink, x, y, w, h, o) => ({ t: 'c', ink, x, y, w, h, ...o });
const sheet = (paper, a, b, start, moves, o) => ({ id: uid(), paper, inks: { a, b }, start, moves, ...o });

export const PAIRS = [['#f6f4ec', '#ff4b2b', '#2b5cff'], ['#f6f4ec', '#ffd000', '#f0368c'], ['#f1f3ee', '#ff5aa5', '#00a05a'], ['#f6f4ec', '#ff7a1a', '#5a3dff'], ['#f3f1ea', '#12b5b0', '#ff4b2b'], ['#f6f4ec', '#c8ef1f', '#ff3f7f'], ['#f1f3ee', '#ffc400', '#0a7cff'], ['#f6f4ec', '#8f6bff', '#00a884']];

export function samples() {
  const now = [
    sheet('#f6f4ec', '#ff4b2b', '#2b5cff', 'b', [
      [ph('dog', ['b', 'k'], 500, 800, 940, 1253)],
      [wd('КУДА', 0, 'a', 500, 226, 950, 350)],
      [st('white', 'p', ring(508, 960, 190, 262)), st('white', 'p', lines([720, 850], [800, 760], [886, 712])), st('white', 'p', lines([812, 668], [892, 708], [862, 800])), wd('на пары', 5, 'k', 650, 560, 0, 92, { r: -.08 })],
    ]),
    sheet('#f6f4ec', '#ffd000', '#f0368c', 'b', [
      [wd('РАБОТА\nЭТО ТО\nЧТО ТЫ\nОБЯЗАН\nДЕЛАТЬ', 1, 'b', 500, 640, 920, 1180), wd('Марк Твен, «Том Сойер», глава 2', 3, 'k', 330, 1330, 0, 24)],
      [co('a', 600, 560, 760, 760, { disc: true })],
      [st('marker', 'k', lines([70, 870], [540, 838], [950, 880], [500, 902], [60, 912], [930, 946])), wd('а если нравится?', 5, 'k', 540, 1262, 0, 62, { r: -.05 })],
    ]),
    sheet('#f1f3ee', '#ff5aa5', '#00a05a', 'b', [
      [{ t: 'z', ink: 'k', x: 560, y: 640, w: 720, h: 760 }],
      [co('a', 660, 420, 700, 640, { r: -.06 }), st('spray', 'a', path(46, (t) => [150 + t * 60 + Math.sin(t * 22) * 60, 260 + t * 640]), { drips: [[20, 0, 210, 8], [34, 14, 300, 6], [42, -12, 180, 9]] })],
      [wd('ТИШЕ', 0, 'b', 420, 930, 700, 86, { n: 5, dx: 26, dy: 92 }), st('white', 'p', path(40, (t) => [760 + Math.sin(t * 13) * 62, 280 + t * 700]))],
    ]),
  ];
  const wall = [
    sheet('#f3f1ea', '#ffc400', '#0a7cff', 'a', [
      [wd('ЗАВТРА', 0, 'b', 500, 122, 930, 150, { n: 7, dy: 160 })], [{ t: 'm', p: path(60, (t) => [300 + Math.sin(t * 7) * 150 * t, 330 + t * 900]) }],
      [co('a', 760, 1130, 520, 520, { disc: true })], [wd('ну или сейчас', 5, 'k', 640, 1300, 0, 70, { r: -.05 })],
    ], { done: true }),
    sheet('#f1f3ee', '#ff5aa5', '#00a05a', 'b', [
      [ph('moth', ['b', 'k'], 500, 700, 1120, 1344)], [co('a', 610, 760, 720, 720, { disc: true })],
      [wd('НЕ ЛОВИ', 1, 'k', 130, 700, 1280, 210, { r: -1.5708 })], [st('pen', 'k', ring(690, 850, 250, 210, 3.2, 120))],
    ], { done: true }),
    sheet('#f6f4ec', '#ffd000', '#f0368c', 'a', [
      [ph('food', ['a', 'k'], 500, 800, 1050, 1020)], [wd('ЭТО\nМОЗГ?', 2, 'b', 500, 236, 930, 420)],
      [...[[430, 690], [548, 676]].flatMap(([x, y]) => [co('p', x, y, 92, 104, { disc: true }), co('k', x + 12, y + 14, 40, 46, { disc: true })]), st('pen', 'k', path(20, (t) => [420 + t * 160, 790 + Math.sin(t * 3.14) * 46]))],
      [wd('уже съел', 5, 'k', 700, 1310, 0, 78, { r: .05 })],
    ], { done: true }),
    sheet('#f6f4ec', '#ff7a1a', '#5a3dff', 'b', [
      [ph('fungi', ['a', 'b'], 540, 800, 1220, 1150, -.05)], [wd('ГРОМЧЕ', 1, 'k', 420, 150, 760, 210, { n: 6, dx: 34, dy: 196 })], [{ t: 'm', p: path(40, (t) => [500 + Math.sin(t * 16) * 60, 560 + t * 420]) }],
    ], { done: true }),
    sheet('#f3f1ea', '#ffc400', '#0a7cff', 'a', [
      [co('a', 640, 470, 780, 780, { disc: true })], [ph('tree', ['b', 'k'], 500, 860, 1040, 1180)], [wd('Я ТУТ', 0, 'k', 300, 170, 500, 190)],
      [st('white', 'p', lines([420, 330], [480, 620], [360, 940])), st('white', 'p', lines([346, 850], [358, 944], [446, 906]))],
    ], { done: true }),
    sheet('#f6f4ec', '#c8ef1f', '#ff3f7f', 'b', [
      [ph('window', ['b', 'k'], 500, 700, 1050, 1440)], [wd('ВЫЙДИ', 1, 'a', 500, 1190, 940, 330)],
      [st('spray', 'p', path(46, (t) => [250 + Math.sin(t * 12.566) * (30 + t * 74), 270 + Math.cos(t * 12.566) * (28 + t * 70)]), { drips: [[14, 6, 220, 9], [30, -18, 150, 7], [40, 14, 320, 8]] }), st('marker', 'k', lines([212, 218], [216, 268])), st('marker', 'k', lines([300, 212], [304, 262])), st('marker', 'k', path(20, (t) => [178 + t * 168, 320 + Math.sin(t * 3.14) * 54]))],
    ], { done: true }),
  ];
  return [...now, ...wall];
}
