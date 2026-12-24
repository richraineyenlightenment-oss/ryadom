import { pipe } from './pipe';
import type { Attached } from './types';

export async function saveOriginal(f: Attached) {
  const blob = await (await fetch(await pipe.url(f.path))).blob(), url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: f.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
