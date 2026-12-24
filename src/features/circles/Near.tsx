import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Поруч', text: 'Тут будуть кола і «25 хвилин поруч».' }, ru: { title: 'Рядом', text: 'Здесь будут круги и «25 минут рядом».' } });
export function Near() { const t = useT(); return <Draft title={t.title} text={t.text} tab />; }
