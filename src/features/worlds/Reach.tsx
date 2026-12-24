// Что мой мир меняет у других. Выбирает автор, набор и предел одни для всех, поэтому чисел вещей здесь нет.
import { View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { FACES, PARTS, REACH, inkOn, mix, type Part, type World } from '@/core/design/worlds';
import { words } from '@/core/i18n';
import { Choice, Glass, Press, T } from '@/core/ui';
import { flip } from './pieces';

const useT = words({
  uk: { title: 'Що твій світ змінює в інших', text: 'Обираєш ти. Шматочки й межа одні для всіх, хоч з першою річчю, хоч із сотою. Усередині свого світу ти завжди повністю.', little: 'Трішки', half: 'Половина', most: 'Майже все', own: 'По-своєму', spot: 'Пляма за річчю', back: 'Увесь фон', letters: 'Літери', card: 'Картка', gel: 'Головна кнопка', keys: 'Інші кнопки', bar: 'Нижня панель', bits: 'Шматочки з країв' },
  ru: { title: 'Что твой мир меняет у других', text: 'Выбираешь ты. Кусочки и предел одни для всех, хоть с первой вещью, хоть с сотой. Внутри своего мира ты всегда целиком.', little: 'Чуть-чуть', half: 'Половина', most: 'Почти всё', own: 'По-своему', spot: 'Пятно за вещью', back: 'Весь фон', letters: 'Буквы', card: 'Карточка', gel: 'Главная кнопка', keys: 'Другие кнопки', bar: 'Нижняя панель', bits: 'Кусочки у краёв' },
});
const SETS: Record<'little' | 'half' | 'most', readonly Part[]> = { little: ['title', 'bits'], half: REACH, most: PARTS.filter((p) => p !== 'spot') };
const same = (a: readonly Part[], b: readonly Part[]) => a.length === b.length && a.every((p) => b.includes(p));
export function Reach({ world, onChange }: { world: World; onChange: (reach: Part[]) => void }) {
  const t = useT(), c = useTheme(), now = world.reach ?? REACH, set = (Object.keys(SETS) as (keyof typeof SETS)[]).find((k) => same(SETS[k], now)) ?? 'own';
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t.title}</T>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Little world={world} now={now} />
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignContent: 'flex-start' }}>{PARTS.map((p) => { const on = now.includes(p), name = t[p === 'title' ? 'letters' : p]; return <Press key={p} accessibilityRole="checkbox" aria-checked={on} label={name} onPress={() => onChange(flip(now, p))} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 13, borderRadius: Math.min(16, c.radius), backgroundColor: on ? c.chip : c.field, borderWidth: 1, borderColor: on ? c.chip : c.line }}><T look="bold" size={15} color={on ? c.on : c.ink}>{name}</T></Press>; })}</View>
      </View>
      <Choice label={t.title} value={set} options={[...(['little', 'half', 'most'] as const).map((id) => ({ id, name: t[id] })), ...(set === 'own' ? [{ id: 'own' as const, name: t.own }] : [])]} onChange={(k) => { if (k !== 'own') onChange([...SETS[k]]); }} />
      <T look="soft">{t.text}</T>
    </Glass>
  );
}
/** Чужой экран в миниатюре: видно, какие места станут твоими. */
function Little({ world: w, now }: { world: World; now: readonly Part[] }) {
  const on = (p: Part) => now.includes(p), face = FACES[w.font], r = Math.min(10, w.shape / 2), GREY = '#aab6be', at = (left: number, top: number, width: number, height: number) => ({ position: 'absolute' as const, left, top, width, height });
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: 96, height: 196, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: '#17130f', backgroundColor: on('back') ? w.b : '#dfe6ea' }}>
      {on('spot') ? <View style={[at(9, 12, 74, 74), { borderRadius: Math.min(37, w.shape + 6), backgroundColor: w.b }]} /> : null}
      <View style={[at(26, 28, 40, 42), { borderRadius: 5, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#17130f' }]} />
      <View style={[at(6, 92, 80, 68), { borderRadius: on('card') ? r : 8, backgroundColor: on('card') ? mix('#ffffff', w.a, 0.3) : '#ffffff', borderWidth: on('card') ? 2 : 0, borderColor: w.edge }]} />
      <T color="#17130f" style={[{ position: 'absolute', left: 13, top: 97 }, on('title') ? { fontFamily: face.family, fontSize: 24 * face.size, lineHeight: 28 } : { fontSize: 15, lineHeight: 24 }]}>Аа</T>
      <View style={[at(13, 132, 42, 20), { borderRadius: on('gel') ? r : 10, backgroundColor: on('gel') ? w.a : GREY, borderWidth: on('gel') ? 1.5 : 0, borderColor: inkOn(w.a) }]} />
      <View style={[at(60, 132, 20, 20), { borderRadius: on('keys') ? r : 10, backgroundColor: on('keys') ? mix(w.b, '#ffffff', 0.4) : GREY, borderWidth: on('keys') ? 2 : 0, borderColor: w.edge }]} />
      <View style={[at(0, 172, 96, 22), { backgroundColor: on('bar') ? mix('#17130f', w.a, 0.34) : '#17130f' }]} /><View style={[at(37, 165, 20, 20), { borderRadius: 10, backgroundColor: on('bar') ? w.a : GREY }]} />
      {on('bits') ? ([[-9, 20, 14], [80, 58, 38], [-7, 128, 62], [82, 146, -10]] as const).map(([x, y, a], i) => <View key={i} style={[at(x, y, 20, 20), { borderRadius: w.shape / 6, backgroundColor: i % 2 ? w.b : w.a, borderWidth: 1, borderColor: '#17130f55', transform: [{ rotate: `${a}deg` }] }]} />) : null}
    </View>
  );
}
