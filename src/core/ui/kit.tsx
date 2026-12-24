import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { ActivityIndicator, Dimensions, Pressable, StyleSheet, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme } from '../design/theme';
import { FONT, MARK, SIZE, SPACE } from '../design/tokens';
import { alpha, mix } from '../design/worlds';
import { touch } from './alive/clay';
import { Icon, type IconName } from './icons';
import { T } from './text';

const DOWN = { x: 0, y: 0 }, END = { x: 0, y: 1 }, STOPS = [0, 0.46, 1] as const;

/** Стекло: подложка для всего, что читают. Живого размытия нет нарочно, на слабых телефонах оно тормозит. */
export function Glass({ style, children, flat, ...p }: ViewProps & { flat?: boolean }) {
  const t = useTheme();
  return <View {...p} style={[{ borderRadius: t.radius, padding: flat ? 0 : SPACE.l, boxShadow: t.edge }, style]}><LinearGradient colors={t.panel} locations={STOPS} start={DOWN} end={END} style={[StyleSheet.absoluteFill, { borderRadius: t.radius }]} />{children}</View>;
}

/** Нажатие с весом: кнопка мнётся, как тесто, и пружинит обратно. label обязателен там, где внутри нет слов. */
export function Press({ children, style, label, onPress, disabled, ...p }: Omit<PressableProps, 'style' | 'children'> & { children?: ReactNode; style?: StyleProp<ViewStyle>; label?: string }) {
  const s = useSharedValue(1), calm = useTheme().calm, move = useAnimatedStyle(() => ({ transform: [{ scaleX: 2 - s.value - (1 - s.value) * 0.5 }, { scaleY: s.value }] }));
  const to = (v: number) => { s.value = calm ? 1 : v < 1 ? withTiming(v, { duration: 90 }) : withSpring(1, { damping: 7, stiffness: 210, mass: 0.8 }); };
  const flex = StyleSheet.flatten(style)?.flex;
  return <Animated.View style={[move, flex ? { flex } : null]}><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} hitSlop={4} {...p} disabled={disabled} onPress={onPress} onPressIn={(e) => { const w = Dimensions.get('window').width; touch.x = e.nativeEvent.pageX - Math.max(0, (w - 500) / 2); touch.y = e.nativeEvent.pageY; to(0.92); }} onPressOut={() => to(1)} style={style}>{children}</Pressable></Animated.View>;
}

interface Btn { title: string; onPress?: () => void; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; label?: string }
/** Главная кнопка: гелевая, красится миром. На экране одна. */
export function Gel({ title, onPress, icon, disabled, busy, style, label }: Btn) {
  const t = useTheme(), off = disabled || busy;
  return (
    <Press onPress={onPress} disabled={off} label={label ?? title} style={[ui.button, { backgroundColor: t.gel, borderRadius: t.gelRadius, opacity: disabled ? 0.55 : 1, boxShadow: !t.gloss ? undefined : `inset 0 0 0 1px ${mix(t.gel, '#000000', 0.3)}, inset 0 -2px 5px #ffffffb0, 0 8px 18px -6px ${alpha(mix(t.gel, '#000000', 0.5), 0.65)}` }, style]}>
      {t.gloss ? <LinearGradient colors={['#ffffffb8', '#ffffff14']} style={[ui.shine, t.gelRadius < 16 && { borderTopLeftRadius: t.gelRadius, borderTopRightRadius: t.gelRadius, borderBottomLeftRadius: t.gelRadius / 2, borderBottomRightRadius: t.gelRadius / 2 }]} /> : null}
      {busy ? <ActivityIndicator color={t.onGel} /> : icon ? <Icon name={icon} color={t.onGel} size={20} /> : null}
      <T look="lead" color={t.onGel} numberOfLines={2} style={{ textAlign: 'center', flexShrink: 1 }}>{title}</T>
    </Press>
  );
}
/** Вторая кнопка: прозрачная. */
export function Clear({ title, onPress, icon, disabled, busy, style, label, danger }: Btn & { danger?: boolean }) {
  const t = useTheme(), k = danger ? null : t.keys, c = danger ? t.danger : (k?.ink ?? t.ink);
  return (
    <Press onPress={onPress} disabled={disabled || busy} label={label ?? title} style={[ui.button, { overflow: 'hidden', opacity: disabled ? 0.55 : 1, borderRadius: k?.radius ?? (t.gloss ? 26 : t.gelRadius), boxShadow: k ? `inset 0 0 0 2px ${k.line}` : !t.gloss ? undefined : t.dark ? 'inset 0 0 0 1px #6f7e90, inset 0 1px 0 #ffffff73' : 'inset 0 0 0 1px #ffffffd0, 0 4px 10px -5px #04264d80' }, !k && !t.gloss && { borderWidth: 1.5, borderColor: alpha(t.ink, 0.5) }, style]}>
      <LinearGradient colors={k ? [mix(k.back, '#ffffff', t.dark ? 0.12 : 0.5), k.back] : !t.gloss ? [t.back, t.back] : t.dark ? ['#4a5462', '#1a202a'] : ['#ffffffd0', '#ffffff70']} style={StyleSheet.absoluteFill} />
      {busy ? <ActivityIndicator color={c} /> : icon ? <Icon name={icon} color={c} size={20} /> : null}
      <T look="bold" color={c} numberOfLines={2} style={{ textAlign: 'center', flexShrink: 1 }}>{title}</T>
    </Press>
  );
}
/** Круглая кнопка со значком. label читает программа для незрячих. */
export function IconButton({ name, label, onPress, on, size = 48, disabled }: { name: IconName; label: string; onPress?: () => void; on?: boolean; size?: number; disabled?: boolean }) {
  const t = useTheme(), k = t.keys;
  return <Press onPress={onPress} label={label} disabled={disabled} aria-selected={on} style={{ width: size, height: size, borderRadius: k ? Math.min(size / 2, k.radius) : size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: disabled ? 0.5 : 1, borderWidth: k ? 2 : 1.5, borderColor: k ? k.line : alpha(t.ink, 0.3) }}><LinearGradient colors={k ? [k.back, k.back, k.back] : t.panel} locations={STOPS} style={StyleSheet.absoluteFill} /><Icon name={name} fill={on} color={k?.ink} /></Press>;
}
/** Чёрная плашка заголовка поверх подложки. */
export function Chip({ children, big }: { children: string; big?: boolean }) {
  const t = useTheme();
  return <View style={{ alignSelf: 'flex-start', backgroundColor: t.chip, paddingHorizontal: 12, paddingTop: 5, paddingBottom: 7, transform: [{ rotate: big ? '-2deg' : '-1.4deg' }] }}><T look="face" color={t.on} size={big ? 46 * t.face.size : 25 * t.face.size}>{children}</T></View>;
}
/** Выбор одного из нескольких. */
export function Choice<V extends string>({ value, options, onChange, label }: { value: V; options: { id: V; name: string }[]; onChange: (v: V) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => { const on = o.id === value; return <Press key={o.id} accessibilityRole="radio" aria-checked={on} label={o.name} onPress={() => onChange(o.id)} style={{ minHeight: SIZE.tap, justifyContent: 'center', paddingHorizontal: 16, borderRadius: Math.min(23, t.radius), backgroundColor: on ? t.chip : t.field, borderWidth: 1, borderColor: on ? t.chip : t.line }}><T look="bold" color={on ? t.on : t.ink} size={15}>{o.name}</T></Press>; })}
    </View>
  );
}
/** Части одного экрана: ряд равных кнопок на стекле. mark: точка «есть новое». */
export function Parts<V extends string>({ value, options, onChange, label }: { value: V; options: { id: V; name: string; mark?: ReactNode }[]; onChange: (v: V) => void; label: string }) {
  const t = useTheme(), r = Math.min(25, t.radius);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', padding: 4, borderRadius: r, boxShadow: t.edge }}>
      <LinearGradient colors={t.panel} locations={STOPS} style={[StyleSheet.absoluteFill, { borderRadius: r }]} />
      {options.map((o) => { const on = o.id === value; return <View key={o.id} style={{ flex: 1 }}><Press accessibilityRole="radio" aria-checked={on} label={o.name} onPress={() => onChange(o.id)} style={{ minHeight: SIZE.tap, alignItems: 'center', justifyContent: 'center', borderRadius: Math.max(0, r - 4), backgroundColor: on ? t.chip : undefined }}><T look="bold" size={15} numberOfLines={1} color={on ? t.on : t.ink}>{o.name}</T>{o.mark ? <View pointerEvents="none" style={{ position: 'absolute', right: 6, top: 6 }}>{o.mark}</View> : null}</Press></View>; })}
    </View>
  );
}
/** Точка «есть новое». Без числа. */
export function Dot() { return <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: MARK, borderWidth: 1.5, borderColor: '#ffffff' }} />; }
export function Field({ label, hint, style, error, ...p }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const t = useTheme();
  return (
    <View style={{ gap: 5 }}>
      <T look="bold" size={15}>{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={mix(t.soft, t.field, 0.25)} {...p} style={[{ fontFamily: FONT.ui, fontSize: 17, color: t.ink, backgroundColor: t.field, borderRadius: Math.min(16, t.radius), borderWidth: 1, borderColor: error ? t.danger : t.line, paddingHorizontal: 14, paddingVertical: 12, minHeight: p.multiline ? 96 : 50, textAlignVertical: p.multiline ? 'top' : 'center' }, style]} />
      {error ? <T look="small" color={t.danger} accessibilityLiveRegion="polite">{error}</T> : hint ? <T look="small">{hint}</T> : null}
    </View>
  );
}
export function Toggle({ value, onChange, title, text }: { value: boolean; onChange: (v: boolean) => void; title: string; text?: string }) {
  const t = useTheme();
  return (
    <Press accessibilityRole="switch" aria-checked={value} label={title} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
      <View style={{ flex: 1 }}><T look="lead">{title}</T>{text ? <T look="soft">{text}</T> : null}</View>
      <View style={{ width: 62, height: 34, borderRadius: 17, backgroundColor: value ? '#2f8f12' : '#7d8b99', padding: 3, alignItems: value ? 'flex-end' : 'flex-start', boxShadow: 'inset 0 2px 5px #00000066' }}><View style={{ width: 34, height: 28, borderRadius: 14, backgroundColor: '#ffffff', boxShadow: '0 3px 6px #00000055' }} /></View>
    </Press>
  );
}
/** Строка списка: разговор, настройка, человек. */
export function Line({ title, text, left, right, onPress, danger }: { title: string; text?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; danger?: boolean }) {
  const t = useTheme();
  return <Press onPress={onPress} disabled={!onPress} label={text ? `${title}. ${text}` : title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 6 }}>{left}<View style={{ flex: 1 }}><T look="lead" color={danger ? t.danger : undefined} numberOfLines={1}>{title}</T>{text ? <T look="soft" numberOfLines={2}>{text}</T> : null}</View>{right ?? (onPress ? <Icon name="next" size={20} color={t.soft} /> : null)}</Press>;
}
export const Rule = () => <View style={{ height: 1, backgroundColor: useTheme().line }} />;

const ui = StyleSheet.create({
  button: { minHeight: SIZE.button, borderRadius: 26, paddingHorizontal: 20, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  shine: { position: 'absolute', left: '5%', right: '5%', top: 2, height: '40%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
});
