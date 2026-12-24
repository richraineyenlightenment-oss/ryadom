import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Покласти', text: 'Тут зʼявиться додавання речі, ідеї або зустрічі.' }, ru: { title: 'Положить', text: 'Здесь появится добавление вещи, идеи или встречи.' } });
export function Make() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
