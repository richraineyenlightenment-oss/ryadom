import { useEffect, useState } from 'react';

/** Дирижёр: слова меняют облик по одному, в случайном порядке и с паузами. on=false: все стоят. */
export function useTurns(n: number, on: boolean, pause = 1700) {
  const [turns, setTurns] = useState<number[]>(() => Array(n).fill(0));
  useEffect(() => {
    if (!on) return; let last = -1, id: ReturnType<typeof setTimeout>;
    const next = () => { id = setTimeout(() => { let k = Math.floor(Math.random() * n); if (k === last && n > 1) k = (k + 1) % n; last = k; setTurns((a) => Array.from({ length: n }, (_, i) => (a[i] ?? 0) + (i === k ? 1 : 0))); next(); }, pause * (0.7 + Math.random() * 0.7)); };
    next(); return () => clearTimeout(id);
  }, [n, on, pause]);
  return turns;
}
