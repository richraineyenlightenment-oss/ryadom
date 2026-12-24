import { words } from '@/core/i18n';
import { Draft } from '@/core/ui';

const useT = words({ uk: { title: 'Розмова', text: 'Тут будуть повідомлення, оригінали файлів і позначки на роботі.' }, ru: { title: 'Разговор', text: 'Здесь будут сообщения, оригиналы файлов и пометки на работе.' } });
export function TalkPage() { const t = useT(); return <Draft title={t.title} text={t.text} />; }
