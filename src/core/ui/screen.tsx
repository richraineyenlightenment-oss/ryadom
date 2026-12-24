import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { ASSETS, type AssetName } from '../data/assets.gen';
import { useFile } from '../data/files';
import { useTheme } from '../design/theme';
import { SIZE, SPACE } from '../design/tokens';
import { useLang, words } from '../i18n';
import { wayAt } from '../places';
import { Slot } from '../slots';
import { Air } from './air';
import { flowFrom } from './alive/gate';
import { Cut } from './cut';
import { useDock } from './dock';
import { useInsets } from './insets';
import { Chip, Gel, Glass, IconButton } from './kit';
import { T } from './text';
import { useToast } from './toast';

const useT = words({ uk: { back: 'Назад', again: 'Спробувати ще', lost: 'Не вдалося завантажити' }, ru: { back: 'Назад', again: 'Попробовать ещё', lost: 'Не удалось загрузить' } });

/** Фон экрана. Обычно это воздух в цветах дня. name: плакат вещи, path: свой, напечатанный при публикации; он лежит в дымке, а не поверх неё. back: проступает мир того, на кого смотришь. air: свои цвета воздуха. */
export function Poster({ name, path, back, air }: { name?: string | null; path?: string | null; back?: boolean; air?: readonly string[] }) {
  const { art: kind, loud } = useTheme(), own = useFile('worlds', path), art = own ?? (name && name !== 'calm' ? ASSETS[`posters/${kind}-${name}` as AssetName] : undefined);
  // Обычный экран стоит на ровном фоне, как вход. Воздух только там, где его принёс чужой мир.
  return <>{air ? <Air colors={air} /> : null}{art ? <Image source={art} style={[StyleSheet.absoluteFill, { opacity: 0.72 }]} contentFit="cover" contentPosition="top" transition={200} accessible={false} /> : null}{back && loud ? <Slot name="world.back" props={{}} /> : null}</>;
}

interface Props { title?: string; poster?: string | null; posterPath?: string | null; /** Свои цвета воздуха вместо цветов дня. */ air?: readonly string[]; back?: boolean; right?: ReactNode; children?: ReactNode; /** false: экран сам управляет прокруткой. */ scroll?: boolean; footer?: ReactNode; /** Экран внутри вкладок: снизу место под панель. */ tab?: boolean; /** Куда ведёт стрелка на экране вкладки. Без этого: в направление, которому экран принадлежит. */ up?: { go: string; name: string } }
export function Screen({ title, poster, posterPath, air, back, right, children, scroll = true, footer, tab, up: over }: Props) {
  const t = useTheme(), ins = useInsets(), tr = useT(), lang = useLang((s) => s.lang), bottom = (tab ? SIZE.tabs + 24 : 16) + ins.bottom + useDock((s) => s.height);
  const way = wayAt(usePathname()), step = tab ? (over ?? (way ? { go: `/to/${way.id}`, name: way[lang] } : null)) : null;
  const head = back || step || title || right ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      {back ? <IconButton name="back" label={tr.back} onPress={() => { const go = () => (router.canGoBack() ? router.back() : router.replace('/')); if (way) flowFrom(t.ink, go); else go(); }} /> : step ? <IconButton name="back" label={`${tr.back}. ${step.name}`} onPress={() => flowFrom(t.ink, () => router.navigate(step.go as Href))} /> : null}
      <View style={{ flex: 1 }}>{!title ? null : poster || posterPath ? <Chip big={!back}>{title}</Chip> : <Cut big={!back}>{title}</Cut>}</View>{right}
    </View>
  ) : null;
  const pad = { paddingTop: ins.top + 14, paddingHorizontal: SPACE.m };
  return (
    <View style={{ flex: 1, backgroundColor: t.back }}>
      <Poster name={poster} path={posterPath} air={air} back />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? <ScrollView style={tab ? { marginBottom: ins.bottom + SIZE.under } : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad, { gap: SPACE.m, paddingBottom: footer ? 16 : tab ? bottom - ins.bottom - SIZE.under : bottom }]}>{head}{children}</ScrollView>
          : <View style={[pad, { flex: 1, gap: SPACE.m, paddingBottom: footer ? 0 : bottom }]}>{head}{children}</View>}
        {footer ? <View style={{ paddingHorizontal: SPACE.m, paddingTop: 8, paddingBottom: bottom }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Загрузка, ошибка и пустота выглядят одинаково во всех разделах. */
export function Loading() { return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator size="large" color={useTheme().ink} /></View>; }
export function Empty({ title, text, action, onPress }: { title: string; text?: string; action?: string; onPress?: () => void }) {
  return <Glass style={{ gap: 10 }}><T look="title">{title}</T>{text ? <T look="soft">{text}</T> : null}{action ? <Gel title={action} onPress={onPress} /> : null}</Glass>;
}
export function Failed({ onPress }: { onPress: () => void }) { const t = useT(); return <Empty title={t.lost} action={t.again} onPress={onPress} />; }

export function Toast() {
  const { text, n } = useToast(), ins = useInsets(), { calm, field, radius } = useTheme();
  if (!text) return null;
  return <Animated.View key={n} entering={calm ? undefined : FadeInUp} exiting={calm ? undefined : FadeOutUp} pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: ins.top + 10, zIndex: 50, maxWidth: 468, alignSelf: 'center', backgroundColor: field, borderRadius: radius }}><Glass style={{ paddingVertical: 12 }}><T look="bold">{text}</T></Glass></Animated.View>;
}
