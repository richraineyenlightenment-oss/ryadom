// Направление. Экран как вход: слово, строка, главная кнопка и остальные под ней. Слово живёт по правилу своего мира: Смотреть это свет, Слушать это волна, Делать это рука, Вместе это касание.
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { SIZE } from '@/core/design/tokens';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { hrefOf, wayOf, type Place, type Way } from '@/core/places';
import { Slot } from '@/core/slots';
import { Clear, Gel, IconButton, T, flowFrom } from '@/core/ui';
import { usePlayer, useTrack } from '@/features/music/player';
import { Stage } from '@/features/worlds/Stage';

const useT = words({ uk: { soon: 'будується', soonLong: 'Пунктиром те, що ще будується', back: 'На головний' }, ru: { soon: 'строится', soonLong: 'Пунктиром то, что ещё строится', back: 'На главный' } });
export function WayHub() { const id = useLocalSearchParams<{ way: string }>().way, way = wayOf(id); return way ? <World key={way.id} way={way} /> : <Redirect href={id === 'center' ? '/me' : '/'} />; }

/** Насколько громко сейчас играет: берём волну самого трека в этой секунде. */
function useVolume() {
  const track = useTrack(); return usePlayer((s) => { if (!s.playing) return 0; const w = track?.wave, k = s.duration ? s.time / s.duration : 0; return Math.max(0.35, w?.length ? w[Math.min(w.length - 1, Math.floor(k * w.length))] / 100 : 0.6); });
}
function World({ way }: { way: Way }) {
  const t = useT(), c = useTheme(), lang = useLang((s) => s.lang), volume = useVolume(), [first, ...rest] = way.places, scenes = useMemo(() => [{ word: way[lang], line: way.line[lang], kind: way.id }], [way, lang]);
  const go = (p: Place) => flowFrom(c.ink, () => router.navigate(hrefOf(p) as Href));
  return (
    <View testID={`way-${way.id}`} style={{ flex: 1 }}>
      <Stage scenes={scenes} rule={way.id} under={SIZE.tabs} level={way.id === 'listen' ? volume : 0} corners={<IconButton name="back" label={t.back} onPress={() => flowFrom(c.ink, () => router.navigate('/'))} />}>
        <Gel title={first[lang][0]} label={`${first[lang][0]}. ${first[lang][1]}`} onPress={() => go(first)} />
        <View style={{ flexDirection: 'row', gap: 9 }}>{rest.map((p) => <View key={p.id} style={{ flex: 1 }}><Clear title={p[lang][0]} label={`${p[lang][0]}. ${p.go ? '' : `${t.soon}. `}${p[lang][1]}`} onPress={() => go(p)} style={[{ paddingHorizontal: 6, minHeight: 56 }, p.go ? null : { borderStyle: 'dashed' }]} />{p.id === 'talks' ? <View pointerEvents="none" style={{ position: 'absolute', right: 8, top: 8 }}><Slot name="tab.mark" props={{ tab: 'people' }} /></View> : null}</View>)}</View>
        <View style={{ minHeight: 22, alignItems: 'center' }}>{rest.some((p) => !p.go) ? <T color={c.soft} style={{ fontSize: 14, lineHeight: 19 }}>{t.soonLong}</T> : null}</View>
      </Stage>
    </View>
  );
}
