import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Правила', text: 'Тут будуть правила, приватність та умови.' }, ru: { title: 'Правила', text: 'Здесь будут правила, приватность и условия.' } });
export function TextPage() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
