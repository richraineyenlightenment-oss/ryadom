import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { APP } from '@/core/config';
import { useMe } from '@/core/data/who';
import { useLang, words } from '@/core/i18n';
import { Clear, Empty, Glass, Screen, T } from '@/core/ui';
import { parse, spans, type Block } from './texts/parse';
import { TEXTS, type TextId } from './texts';

const useT = words({
  uk: { gone: 'Такої сторінки немає', mail: 'адреса зʼявиться до запуску', draft: 'Чернетка від 24 грудня 2026 року. До запуску її перевірить юрист.', remove: 'Перейти до видалення' },
  ru: { gone: 'Такой страницы нет', mail: 'адрес появится до запуска', draft: 'Черновик от 24 декабря 2026 года. До запуска его проверит юрист.', remove: 'Перейти к удалению' },
});
const open = (to: string) => (to.startsWith('/') ? router.push(to as '/') : void Linking.openURL(to));
function Rich({ text, look }: { text: string; look?: 'soft' }) {
  return <T look={look}>{spans(text).map((s, i) => (s.to ? <T key={i} look="bold" accessibilityRole="link" onPress={() => open(s.to!)} style={{ textDecorationLine: 'underline' }}>{s.text}</T> : s.bold ? <T key={i} look="bold">{s.text}</T> : s.text))}</T>;
}
function Part({ b }: { b: Block }) {
  if (b.kind === 'li') return <View style={{ flexDirection: 'row', gap: 8 }}><T>•</T><View style={{ flex: 1 }}><Rich text={b.text} /></View></View>;
  if (b.kind === 'row') return <View><T look="bold">{b.cells[0]}</T>{b.cells.slice(1).map((c, i) => <Rich key={i} text={c} look={i ? 'soft' : undefined} />)}</View>;
  return <Rich text={b.text} />;
}
/** /page/rules, /page/privacy, /page/terms, /page/child-safety, /page/delete. Открываются без входа. */
export function TextPage({ id }: { id?: TextId }) {
  const p = useLocalSearchParams<{ id: string }>(), t = useT(), { lang } = useLang(), me = useMe(), key = id ?? p.id, doc = Object.hasOwn(TEXTS, key ?? '') ? TEXTS[key as TextId] : null;
  if (!doc) return <Screen back><Empty title={t.gone} /></Screen>;
  const fill = (s: string) => s.replace(/\{\{NAME\}\}/g, APP.name).replace(/\{\{EMAIL\}\}/g, APP.contact || t.mail);
  return (
    <Screen title={doc[lang].title} back>
      {doc.draft ? <Glass><T look="soft">{t.draft}</T></Glass> : null}
      {parse(fill(doc[lang].body)).map((s, i) => <Glass key={i} style={{ gap: 10 }}>{s.title ? <T look="title">{s.title}</T> : null}{s.blocks.map((b, n) => <Part key={n} b={b} />)}</Glass>)}
      {key === 'delete' && me ? <Clear title={t.remove} onPress={() => router.push('/settings/leave')} /> : null}
    </Screen>
  );
}
export const RulesPage = () => <TextPage id="rules" />;
export const PrivacyPage = () => <TextPage id="privacy" />;
export const TermsPage = () => <TextPage id="terms" />;
export const ChildPage = () => <TextPage id="child-safety" />;
export const DeletePage = () => <TextPage id="delete" />;
