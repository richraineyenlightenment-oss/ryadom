import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Поскаржитися', text: 'Тут буде скарга на річ, повідомлення або людину.' }, ru: { title: 'Пожаловаться', text: 'Здесь будет жалоба на вещь, сообщение или человека.' } });
export function Report() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
