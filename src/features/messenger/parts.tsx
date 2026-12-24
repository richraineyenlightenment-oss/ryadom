import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useFile } from '@/core/data/files';
import { useTheme } from '@/core/design/theme';
import { MARK, SPACE } from '@/core/design/tokens';
import { alpha, contrast, type World } from '@/core/design/worlds';
import { IconButton, Icon, Press, T, useInsets, type IconName } from '@/core/ui';
import type { Target } from './data';
import { useSound } from './sound';
import { clock } from './types';
import { useT } from './words';

/** Цвет человечка: основной цвет мира, а если он сливается с фоном, второй. */
export function useBuddyColor(w: World) { const t = useTheme(); return contrast(w.edge, t.field) < 1.8 && contrast(w.a, t.field) > contrast(w.edge, t.field) ? w.a : w.edge; }

/** Где коснулись. В браузере у нажатия другие имена полей. */
export function touchAt(e: { nativeEvent: object }) { const n = e.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number }; return { x: n.locationX ?? n.offsetX ?? 0, y: n.locationY ?? n.offsetY ?? 0 }; }

/** Лист снизу. Закрывается касанием мимо и кнопкой «Назад». */
export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const t = useTheme(), ins = useInsets(), tr = useT();
  return (
    <Modal transparent animationType={t.calm || Platform.OS === 'web' ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel={tr.close} accessibilityRole="button" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: '#00000080' }]} />
        <View accessibilityViewIsModal accessibilityLabel={label} style={{ width: '100%', maxWidth: 500, padding: SPACE.m, paddingBottom: ins.bottom + SPACE.m }}>
          <View style={{ borderRadius: t.radius, padding: SPACE.l, gap: 6, backgroundColor: t.field, boxShadow: t.edge }}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}
export function Row({ icon, title, onPress, danger }: { icon: IconName; title: string; onPress: () => void; danger?: boolean }) {
  const t = useTheme(), c = danger ? t.danger : t.ink;
  return <Press onPress={onPress} label={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50 }}><Icon name={icon} color={c} /><T look="lead" color={c} style={{ flex: 1 }}>{title}</T></Press>;
}
/** Во весь экран: рассмотреть и пометить. */
export function Full({ title, onClose, right, children }: { title: string; onClose: () => void; right?: ReactNode; children: ReactNode }) {
  const t = useTheme(), ins = useInsets(), tr = useT();
  return (
    <Modal animationType={t.calm || Platform.OS === 'web' ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: t.back }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, width: '100%', maxWidth: 500, paddingTop: ins.top + 14, paddingHorizontal: SPACE.m, paddingBottom: ins.bottom + 14, gap: SPACE.m }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconButton name="close" label={tr.close} onPress={onClose} /><View style={{ flex: 1, alignItems: 'flex-start' }}><T look="lead" numberOfLines={1} color={t.on} style={{ backgroundColor: t.chip, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' }}>{title}</T></View>{right}</View>
          {children}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export const useSource = (target: Target | null) => { const a = useFile('things', target?.from === 'things' ? target.path : null), b = useFile('talks', target?.from === 'talks' ? target.path : null); return target?.from === 'things' ? a : b; };

/** Кусок фото вокруг точки, чтобы было понятно, о чём речь, не открывая. */
export function Crop({ target, x, y, size = 76 }: { target: Target; x: number; y: number; size?: number }) {
  const src = useSource(target), t = useTheme(), [ratio, setRatio] = useState(target.width && target.height ? target.width / target.height : 1);
  const w = Math.max(size * 2.2, size * 2.2 * ratio), h = w / ratio, slip = (part: number, all: number) => Math.min(0, Math.max(size - all, size / 2 - part * all)), left = slip(x, w), top = slip(y, h);
  return (
    <View style={{ width: size, height: size, borderRadius: Math.min(14, t.radius), overflow: 'hidden', backgroundColor: t.field }}>
      <Image source={src} accessible={false} onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} contentFit="fill" style={{ position: 'absolute', left, top, width: w, height: h }} />
      <Dot x={left + x * w} y={top + y * h} />
    </View>
  );
}
export function Dot({ x, y, n, on, size = 22 }: { x: number; y: number; n?: number; on?: boolean; size?: number }) {
  return <View pointerEvents="none" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: on ? MARK : alpha(MARK, 0.75), borderWidth: 2.5, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px #00000088' }}>{n ? <T color="#ffffff" look="bold" style={{ fontSize: 12, lineHeight: 14 }}>{n}</T> : null}</View>;
}

/** Волна или простая полоса, если громкость не посчитана: выдуманную волну не рисуем. */
export function Wave({ part, wave, ticks = [], onSeek, height = 44, label }: { part: number; wave?: number[]; ticks?: number[]; onSeek?: (part: number) => void; height?: number; label: string }) {
  const t = useTheme(), [w, setW] = useState(0), soft = alpha(t.ink, 0.28);
  const step = (d: number) => onSeek?.(Math.min(1, Math.max(0, part + d)));
  return (
    <Pressable accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05)}
      disabled={!onSeek} onLayout={(e) => setW(e.nativeEvent.layout.width)} onPress={(e) => { const { x } = touchAt(e); if (w) onSeek?.(Math.min(1, Math.max(0, x / w))); }} style={{ height, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {wave ? wave.map((v, i) => <View key={i} pointerEvents="none" style={{ flex: 1, height: `${Math.max(8, v)}%`, borderRadius: 2, backgroundColor: i / wave.length < part ? t.ink : soft }} />)
        : <View pointerEvents="none" style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: soft }}><View style={{ width: `${part * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.ink }} /></View>}
      {ticks.map((p, i) => <View key={`t${i}`} pointerEvents="none" style={{ position: 'absolute', left: `${Math.min(1, p) * 100}%`, top: 0, bottom: 0, width: 3, marginLeft: -1.5, borderRadius: 2, backgroundColor: MARK }} />)}
    </Pressable>
  );
}
export function PlayButton({ k, src, at, size = 46 }: { k: string; src: { from: 'things' | 'talks'; path: string }; at?: number; size?: number }) {
  const s = useSound(), tr = useT(), on = s.key === k && s.playing;
  return <IconButton name={on ? 'pause' : 'play'} label={on ? tr.pause : tr.play} size={size} onPress={() => (on ? s.stop() : s.toggle(k, src, s.key === k && s.at > 0 ? undefined : at))} />;
}
/** Голосовое или присланный звук одной строкой. */
export function Track({ k, src, seconds, wave, ticks }: { k: string; src: { from: 'things' | 'talks'; path: string }; seconds?: number | null; wave?: number[]; ticks?: number[] }) {
  const s = useSound(), tr = useT(), on = s.key === k, len = (on && s.length) || seconds || 0, at = on ? s.at : 0;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 200 }}><PlayButton k={k} src={src} /><View style={{ flex: 1 }}><Wave label={tr.timeHint} height={30} part={len ? Math.min(1, at / len) : 0} wave={wave} ticks={len ? ticks?.map((x) => x / len) : undefined} onSeek={(p) => s.toggle(k, src, p * len)} /></View><T look="small" style={{ minWidth: 34, textAlign: 'right' }}>{len ? clock(on && at ? at : len) : ''}</T></View>;
}
/** Тикает раз в секунду, пока идёт запись. */
export function useTick(on: boolean) { const [n, set] = useState(0); useEffect(() => { if (!on) return; set(0); const from = Date.now(), i = setInterval(() => set((Date.now() - from) / 1000), 250); return () => clearInterval(i); }, [on]); return n; }
export const Glow = ({ colors }: { colors: [string, string] }) => <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />;
