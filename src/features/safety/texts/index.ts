// Источник: /mnt/project-files/ryadom/texts. Здесь тексты сверены с тем, что приложение действительно делает.
import { child } from './child';
import { privacy } from './privacy';
import { remove } from './remove';
import { rules } from './rules';
import { terms } from './terms';

export interface Doc { draft?: boolean; uk: { title: string; body: string }; ru: { title: string; body: string } }
export const TEXTS = { rules, privacy, terms, 'child-safety': child, delete: remove } satisfies Record<string, Doc>;
export type TextId = keyof typeof TEXTS;
