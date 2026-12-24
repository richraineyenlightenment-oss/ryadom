import { useInfect, type Level } from '@/core/design/theme';
import type { World } from '@/core/design/worlds';

/** То же, что useInfect, но частью экрана: можно надеть мир, когда данные уже пришли. */
export function Dress({ world, level = 1 }: { world: World; level?: Level }) { useInfect(world, level); return null; }
