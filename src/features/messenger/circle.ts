import type { World } from '@/core/design/worlds';

type Head = { id: string; name: string; world: World; /** Страница круга или команды. */ to: string } | null;
/** Название и мир общего разговора дают «Сообщества» и «Связи». Хук ставится один раз при запуске, до первого показа. */
export const circleOfTalk: { use: (talk: string | undefined) => Head } = { use: () => null };
