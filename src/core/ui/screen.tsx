import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { ASSETS, type AssetName } from '../data/assets.gen';
import { useFile } from '../data/files';
import { useTheme } from '../design/theme';
import { SIZE, SPACE } from '../design/tokens';
import { words } from '../i18n';
import { Slot } from '../slots';
import { useDock } from './dock';
import { useInsets } from './insets';
import { Chip, Gel, Glass, IconButton } from './kit';
import { T } from './text';
import { useToast } from './toast';

const useT = words({ uk: { back: 'Назад', again: 'Спробувати ще', lost: 'Не вдалося завантажити' }, ru: { back: 'Назад', again: 'Попробовать ещё', lost: 'Не удалось загрузить' } });

/** Плакат: готовая картинка в две краски. name — встроенный плакат, path — свой, напечатанный при публикации. back: поверх плаката проступает мир того, на кого смотришь. */
export function Poster({ name = 'calm', path, back }: { name?: string | null; path?: string | null; back?: boolean }) {
  const { id, loud } = useTheme(), own = useFile('worlds', path), key = `posters/${id}-${name}` as AssetName;
  return <><Image source={own ?? ASSETS[key] ?? ASSETS[`posters/${id}-calm`]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={200} accessible={false} />{back && loud ? <Slot name="world.back" props={{}} /> : null}</>;
}

interface Props { title?: string; poster?: string | null; posterPath?: string | null; back?: boolean; right?: ReactNode; children?: ReactNode; /** false: экран сам управляет прокруткой. */ scroll?: boolean; footer?: ReactNode; /** Экран внутри вкладок: снизу место под панель. */ tab?: boolean }
export function Screen({ title, poster, posterPath, back, right, children, scroll = true, footer, tab }: Props) {
  const t = useTheme(), ins = useInsets(), tr = useT(), bottom = (tab ? SIZE.tabs + 24 : 16) + ins.bottom + useDock((s) => s.height);
  const head = back || title || right ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      {back ? <IconButton name="back" label={tr.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
      <View style={{ flex: 1 }}>{title ? <Chip big={!back}>{title}</Chip> : null}</View>{right}
    </View>
  ) : null;
  const pad = { paddingTop: ins.top + 14, paddingHorizontal: SPACE.m };
  return (
    <View style={{ flex: 1, backgroundColor: t.back }}>
      <Poster name={poster} path={posterPath} back />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad, { gap: SPACE.m, paddingBottom: footer ? 16 : bottom }]}>{head}{children}</ScrollView>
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
