// Подложки: печать в две краски, огромные слова и след руки. На них лежат предметы.
// Три вида отличаются тем, как встречаются два вкуса, а устройство экранов одно и то же.
import { natural } from './print.js';

export const SKINS = [
  { id: 'print', name: 'Печать', dark: false },
  { id: 'lack', name: 'Лак', dark: true },
  { id: 'paper', name: 'Бумага', dark: false },
];
const path = (n, f) => { const p = []; for (let i = 0; i <= n; i++) { const [x, y] = f(i / n, i); p.push(Math.round(x), Math.round(y)); } return p; };
const lines = (...q) => path((q.length - 1) * 9, (t) => { const m = q.length - 1, k = Math.min(m - 1, Math.floor(t * m)), u = t * m - k; return [q[k][0] + (q[k + 1][0] - q[k][0]) * u, q[k][1] + (q[k + 1][1] - q[k][1]) * u]; });
const st = (tool, ink, p, o) => ({ t: 's', tool, ink, p, seed: p.length + p[0], ...o });
const ph = (src, inks, o) => ({ t: 'f', src: `img/${src}.jpg`, inks, x: 500, y: 990, w: 1490, h: 1986, r: 0, ...o });
const wd = (text, font, ink, x, y, w, h, o) => ({ t: 'w', text, font, ink, x, y, w: w || natural(text, font, h), h, ...o });
const co = (ink, x, y, w, h, o) => ({ t: 'c', ink, x, y, w, h, ...o });
const scrawl = (x, y, w, h, n) => path(n * 8, (t) => [x + t * w, y + Math.sin(t * n * 3.14) * h * (.7 + .3 * Math.sin(t * 9))]);

const COLORS = {
  print: { paper: '#f7f5ee', beat: ['#ff4f9a', '#1597ff'], jacket: ['#ffd400', '#1597ff'], idea: ['#28c7ff', '#ff5aa5'], moth: ['#c6ee12', '#8a5bff'], pad: ['#ff7a1a', '#0a9b6c'], end: ['#ff8a1c', '#7a3dff'], near: ['#9be015', '#1597ff'], calm: ['#28c7ff', '#ff5aa5'] },
  lack: { paper: '#07090d', beat: ['#ff2b9d', '#19c8ff'], jacket: ['#c9ff1f', '#19c8ff'], idea: ['#8a5bff', '#19c8ff'], moth: ['#c9ff1f', '#ff2b9d'], pad: ['#ff8a1c', '#19c8ff'], end: ['#ff8a1c', '#ff2b9d'], near: ['#c9ff1f', '#19c8ff'], calm: ['#19c8ff', '#8a5bff'] },
  paper: { paper: '#ffffff', beat: ['#ff4f9a', '#17130f'], jacket: ['#ffd400', '#ff3b1f'], idea: ['#28c7ff', '#ff3b1f'], moth: ['#c6ee12', '#ff5aa5'], pad: ['#ff7a1a', '#1733ff'], end: ['#ff8a1c', '#7a3dff'], near: ['#c6ee12', '#1597ff'], calm: ['#28c7ff', '#ffd400'] },
};
const NAMES = { mykyta: 'МИ\nКИ\nТА', matvey: 'МАТ\nВЕЙ', anya: 'АНЯ', lev: 'ЛЕВ', ira: 'ИРА' };
export function art(name, skin) {
  const [kind, who] = name.split(':'), { dark, id } = SKINS[skin], set = COLORS[id], [a, b] = set[kind] ?? set.calm, flat = id === 'paper', field = co('a', 500, 990, 1040, 2020), sky = (src, o) => (flat ? field : ph(src, ['a'], o)), lay = flat ? 'k' : 'b';
  const OPS = {
    beat: () => [sky('noon'), wd('ГНИ\nЛУШ\nКИ', 1, flat ? 'p' : 'b', 500, 640, 960, 1130), st('spray', dark ? 'a' : 'k', scrawl(90, 1190, 820, 60, 9), { drips: [[20, 0, 150, 8], [46, 6, 230, 6]] })],
    jacket: () => [sky('clouds'), wd('ОСТРО', 0, lay, 130, 720, 1180, 230, { r: -1.5708 }), wd('ОСТРО', 0, flat ? 'b' : 'a', 872, 720, 1180, 230, { r: 1.5708 }), st('marker', 'k', lines([230, 1240], [420, 1150], [560, 1250], [760, 1140], [900, 1220]))],
    idea: () => [sky('clouds', { r: 3.1416 }), wd('ДВЕРЬ', 1, 'b', 500, 300, 940, 260, { n: 4, dy: 262 }), { t: 'm', p: path(80, (t) => [500 + Math.sin(t * 11) * 120 * t, 420 + t * 800]) }],
    moth: () => [sky('noon'), co('b', 560, 640, 900, 900, { disc: true }), wd('СОСЕДИ', 1, 'k', 500, 1150, 980, 330), st('pen', 'k', scrawl(80, 230, 800, 46, 13))],
    pad: () => [sky('day'), ...[0, 1, 2, 3, 4].map((i) => wd('ЗАБОР', 1, i % 2 ? lay : flat ? 'b' : 'a', 108 + i * 196, 690 + (i % 2) * 40, 1140, 176, { r: -1.5708 })), st('white', 'p', lines([20, 420], [980, 380])), st('white', 'p', lines([20, 1060], [980, 1100]))],
    end: () => [sky('dusk'), wd('ВСЁ', 0, flat ? 'b' : 'b', 500, 520, 960, 560), st('spray', 'a', path(60, (t) => [500 + Math.cos(t * 12.6) * 330, 560 + Math.sin(t * 12.6) * 260]))],
    near: () => [sky('day'), wd('РЯ\nДОМ', 1, lay, 500, 1420, 980, 1000)],
    who: () => [sky('clouds'), wd(NAMES[who], 1, lay, 500, 1240, 980, 1300), st('spray', 'b', scrawl(80, 1880, 840, 50, 7))],
    calm: () => [sky('noon'), st('marker', lay, scrawl(-20, 700, 1040, 220, 7)), st('spray', 'b', scrawl(60, 1500, 880, 120, 5))],
  };
  return { dark, paper: set.paper, inks: { a, b }, ops: OPS[kind]() };
}
