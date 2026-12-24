import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Тебе кличуть', text: 'Тут буде запрошення в дизайні того, хто кличе.' }, ru: { title: 'Тебя зовут', text: 'Здесь будет приглашение в дизайне того, кто зовёт.' } });
export function Invite() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
