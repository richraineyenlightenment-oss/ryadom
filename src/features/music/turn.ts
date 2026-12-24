/** Сначала по одной вещи от каждого, потом вторые: кто выложил много, не закрывает остальных. */
export function inTurn<X extends { author_id: string }>(things: X[]): X[] { const nth = things.map((x, i) => things.slice(0, i).filter((y) => y.author_id === x.author_id).length); return things.map((x, i) => [nth[i], i, x] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , x]) => x); }
