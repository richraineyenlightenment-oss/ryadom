import type { World } from '@/core/design/worlds';

type Head = { id: string; name: string; world: World } | null;
/** Название и мир круга даёт направление «Сообщества». Хук ставится один раз при запуске, до первого показа. */
export const circleOfTalk: { use: (talk: string | undefined) => Head } = { use: () => null };
