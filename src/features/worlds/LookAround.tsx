// «Осмотреться»: чужие вещи без аккаунта. Внизу всегда одна дверь.
import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Gel, useInsets } from '@/core/ui';
import { Today } from '@/features/feed/Today';

const useT = words({ uk: { bring: 'Увійти зі своєю річчю' }, ru: { bring: 'Войти со своей вещью' } });
export function LookAround() {
  const t = useT(), c = useTheme(), ins = useInsets(), me = useMe();
  if (me) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <Today />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom + 10, paddingTop: 10, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: c.bar }}>
        <Gel title={t.bring} onPress={() => router.push('/bring')} />
      </View>
    </View>
  );
}
