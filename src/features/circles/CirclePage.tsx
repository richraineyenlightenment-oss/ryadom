import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Коло', text: 'Тут буде полиця кола, одна розмова і зустрічі.' }, ru: { title: 'Круг', text: 'Здесь будет полка круга, один разговор и встречи.' } });
export function CirclePage() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
