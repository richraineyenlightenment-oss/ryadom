import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Нові люди', text: 'Тут модератор дивиться речі на вхід і відповідає особисто.' }, ru: { title: 'Новые люди', text: 'Здесь модератор смотрит вещи на вход и отвечает лично.' } });
export function Review() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
