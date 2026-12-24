import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Твій світ', text: 'Тут обирають фарби, літери, фактуру та ефект.' }, ru: { title: 'Твой мир', text: 'Здесь выбирают краски, буквы, фактуру и эффект.' } });
export function WorldEditor() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
