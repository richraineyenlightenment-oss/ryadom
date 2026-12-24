// Костюм мира на примерке: краски, буквы, форма и знак одной карточкой.
import { View } from 'react-native';
import { InWorld } from '@/core/design/theme';
import { SHADOW } from '@/core/design/tokens';
import { FACES, inkOn, type World } from '@/core/design/worlds';
import { Icon, Motif, Press, T } from '@/core/ui';

export function Suit({ world: w, name, on, onPress, children }: { world: World; name: string; on: boolean; onPress: () => void; children: React.ReactNode }) {
  const f = FACES[w.font];
  return (
    <InWorld world={w}>
      <Press accessibilityRole="radio" aria-checked={on} label={name} onPress={onPress} style={{ width: 232, height: 330, borderRadius: Math.max(2, w.shape), overflow: 'hidden', backgroundColor: w.b, borderWidth: on ? 6 : 2, borderColor: on ? '#ffffff' : w.edge, boxShadow: SHADOW.thing, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: 420, height: 150, backgroundColor: w.a, transform: [{ rotate: '-24deg' }] }} />
        {([[-18, 14, 92, -20], [158, -14, 104, 24], [170, 196, 84, 10], [-30, 222, 110, 40]] as const).map(([left, top, size, turn], i) => <View key={i} style={{ position: 'absolute', left, top, transform: [{ rotate: `${turn}deg` }] }}><Motif world={w} size={size} color={i % 2 ? w.b : w.a} /></View>)}
        <View style={{ transform: [{ rotate: '-4deg' }] }}>{children}</View>
        <View style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: w.a, paddingHorizontal: 12, paddingVertical: 6, borderRadius: w.shape / 2 }}><T style={{ fontFamily: f.family, fontSize: 24 * f.size, lineHeight: 30 }} color={inkOn(w.a)}>{name}</T></View>
        {on ? <View style={{ position: 'absolute', right: 10, top: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={22} color="#17130f" /></View> : null}
      </Press>
    </InWorld>
  );
}
