// «Осмотреться»: чужие вещи без аккаунта. Внизу всегда одна дверь.
import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Gel, IconButton, useInsets } from '@/core/ui';
import { Today } from '@/features/feed/Today';

const useT = words({ uk: { bring: 'Увійти зі своєю річчю', back: 'На вхід' }, ru: { bring: 'Войти со своей вещью', back: 'Ко входу' } });
export function LookAround() {
  const t = useT(), c = useTheme(), ins = useInsets(), me = useMe();
  if (me) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <Today />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom + 10, paddingTop: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.bar }}>
        <IconButton name="back" label={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/enter'))} /><View style={{ flex: 1 }}><Gel title={t.bring} onPress={() => router.push('/bring')} /></View>
      </View>
    </View>
  );
}
