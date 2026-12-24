// Живое слово: стоит на месте и перескакивает между обликами. Скачок короткий, со сбоем, потом долгая пауза.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../design/theme';
import { cellsOf, dress, type Layer, type Paint, type Suit } from './suits';

/** Каждый запуск начинается с других обликов. */
const START = Math.floor(Math.random() * 97);
const PAD = 16, FRAME = 58;
/** Кусок слова во время скачка: старое или новое, где вырезано и куда съехало. */
interface Bit { on: 0 | 1 | 2; x: number; y: number; w: number; h: number; dx: number }
interface Props {
  text: string; w: number; h: number; suits: readonly Suit[]; /** Меняется на единицу: пора сменить облик. */ turn: number; seed?: number;
  /** Какой облик надет: по нему настраивается всё вокруг. */ onSuit?: (n: number) => void; /** Не менять никогда. */ still?: boolean; dark?: boolean; /** С какого облика начать. Без него начало случайное. */ from?: number;
}
export function Alive({ text, w, h, suits, turn, seed = 1, onSuit, still, dark, from }: Props) {
  const theme = useTheme(), night = dark ?? theme.dark, calm = theme.calm || still, id = useId().replace(/\W/g, ''), first = useRef(turn), [at, setAt] = useState(() => from ?? (Math.floor(seed) + (calm ? 0 : START)) % suits.length), [bits, setBits] = useState<Bit[] | null>(null);
  const next = (at + 1) % suits.length, third = (at + 2) % suits.length, tell = useRef(onSuit);
  useEffect(() => { tell.current = onSuit; }); useEffect(() => { tell.current?.(at); }, [at]);
  useEffect(() => {
    if (turn === first.current || calm) return; first.current = turn;
    const cells = cellsOf(text, w), full = w + 2 * PAD, any = Math.random, bands = (on: 0 | 1, k: number): Bit[] => { const a = h * (0.2 + any() * 0.25), b = a + h * (0.15 + any() * 0.25); return [[-PAD, a, 0], [a, b, (any() < 0.5 ? -1 : 1) * k], [b, h + PAD, (any() - 0.5) * k]].map(([y, to, dx]) => ({ on, x: -PAD, y, w: full, h: to - y, dx })); };
    const letters = (part: number, wild: boolean): Bit[] => cells.map((c) => ({ on: any() < part ? 1 : wild && any() < 0.4 ? 2 : 0, x: c.x - 1.5, y: -PAD, w: c.w + 3, h: h + 2 * PAD, dx: any() < 0.3 ? (any() - 0.5) * 9 : 0 }));
    const film: Bit[][] = [bands(0, 12), letters(0.3, true), letters(0.6, true), bands(1, 16), letters(0.85, false), bands(1, 5)]; let n = 0;
    const step = () => { if (n < film.length) { setBits(film[n++]); return; } clearInterval(timer); setBits(null); setAt(next); }, timer = setInterval(step, FRAME); step();
    return () => clearInterval(timer);
  // Скачок один на каждый turn, остальное берём каким застали.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, calm]);
  // Перерисовка во время сбоя не должна терять скачок, если родитель сменил размер.
  const layers = useMemo(() => dress(text, suits[at % suits.length], w, h, night, seed), [text, suits, at, w, h, night, seed]);
  const after = useMemo(() => (bits ? [dress(text, suits[next], w, h, night, seed), dress(text, suits[third], w, h, night, seed)] : null), [!!bits, text, suits, next, third, w, h, night, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const sets = [layers, after?.[0] ?? layers, after?.[1] ?? layers], paints = new Map<string, Exclude<Paint, string>>(); for (const s of bits ? sets : [layers]) for (const l of s) if (l.fill && typeof l.fill === 'object') paints.set(keyOf(l.fill), l.fill);
  const draw = (list: Layer[]) => list.map((l, i) => <Path key={i} d={l.d} fill={!l.fill ? 'none' : typeof l.fill === 'string' ? l.fill : `url(#${id}${keyOf(l.fill)})`} stroke={l.stroke} strokeWidth={l.stroke ? l.sw : undefined} strokeDasharray={l.dash} strokeLinejoin="round" opacity={l.op ?? 1} />);
  return (
    <Svg width={w + 2 * PAD} height={h + 2 * PAD} viewBox={`${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}`} style={{ margin: -PAD }} pointerEvents="none" accessible={false}>
      <Defs>{[...paints].map(([k, p]) => <Fill key={k} id={id + k} p={p} w={w} h={h} />)}{bits?.map((b, i) => <ClipPath key={i} id={`${id}c${i}`}><Rect x={b.x} y={b.y} width={b.w} height={Math.max(0.1, b.h)} /></ClipPath>)}</Defs>
      {bits ? bits.map((b, i) => <G key={i} x={b.dx}><G clipPath={`url(#${id}c${i})`}>{draw(sets[b.on])}</G></G>) : draw(layers)}
    </Svg>
  );
}
const keyOf = (p: Exclude<Paint, string>) => `${p.k}${p.a}${p.b}`.replace(/\W/g, '');
function Fill({ id, p, w, h }: { id: string; p: Exclude<Paint, string>; w: number; h: number }) {
  if (p.k === 'sun') { const cut = [0.5, 0.6, 0.69, 0.77, 0.84, 0.9, 0.95]; return <LinearGradient id={id} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">{[<Stop key="top" offset="0" stopColor={p.b} />, ...cut.flatMap((y, i) => { const gap = 0.012 + i * 0.006; return [<Stop key={`a${i}`} offset={y} stopColor={p.a} />, <Stop key={`b${i}`} offset={y} stopColor={p.a} stopOpacity={0} />, <Stop key={`c${i}`} offset={y + gap} stopColor={p.a} stopOpacity={0} />, <Stop key={`d${i}`} offset={y + gap} stopColor={p.a} />]; }), <Stop key="end" offset="1" stopColor={p.a} />]}</LinearGradient>; }
  if (p.k === 'dots') return <Pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse"><Rect width={7} height={7} fill={p.b} /><Path d="M3.5 .4a3.1 3.1 0 1 0 .01 0z" fill={p.a} /></Pattern>;
  if (p.k === 'cross') return <Pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse"><Rect width={8} height={8} fill={p.a} /><Path d="M1.500 1.500l5 5M6.500 1.500l-5 5" stroke={p.b} strokeWidth={1.1} /></Pattern>;
  if (p.k === 'grooves') return <Pattern id={id} width={20} height={5} patternUnits="userSpaceOnUse"><Rect width={20} height={4} fill={p.a} /></Pattern>;
  // Кадры в кадре: свет из дальнего окна.
  return <Pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">{[0, 1, 2, 3, 4, 5, 6].map((i) => { const k = 1 - i / 7; return <Rect key={i} x={w * 0.62 * (1 - k)} y={h * 0.5 * (1 - k)} width={w * k * k} height={h * k} fill={[p.a, '#bfe0ff', p.b, '#ffffff', '#ff7a4a', p.b, p.a][i]} />; })}</Pattern>;
}
