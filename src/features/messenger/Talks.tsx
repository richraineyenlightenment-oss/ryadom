import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Розмови', text: 'Тут будуть розмови навколо речей.' }, ru: { title: 'Разговоры', text: 'Здесь будут разговоры вокруг вещей.' } });
export function Talks() { const t = useT(); return <Draft title={t.title} text={t.text} tab />; }
