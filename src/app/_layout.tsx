import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { DataProvider } from '@/core/data/query';
import { useSession } from '@/core/data/who';
import { ThemeProvider, useTheme } from '@/core/design/theme';
import { CLIP } from '@/core/design/tokens';
import { Slot } from '@/core/slots';
import { Gate, Toast, useDock, useInsets } from '@/core/ui';
import '@/features/all';

export { ErrorBoundary } from '@/core/ui/crash';
SplashScreen.preventAutoHideAsync();

export default function Root() {
  const [fonts, lost] = useFonts({
    ui: require('../../assets/fonts/ui.ttf'), ui_semi: require('../../assets/fonts/ui_semi.ttf'), ui_bold: require('../../assets/fonts/ui_bold.ttf'), hand: require('../../assets/fonts/hand.ttf'), hand_bold: require('../../assets/fonts/hand_bold.ttf'), big: require('../../assets/fonts/big.ttf'),
    dela: require('../../assets/fonts/dela.ttf'), unbounded: require('../../assets/fonts/unbounded.ttf'), yeseva: require('../../assets/fonts/yeseva.ttf'), handjet: require('../../assets/fonts/handjet.ttf'), pangolin: require('../../assets/fonts/pangolin.ttf'),
  });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DataProvider><ThemeProvider>{fonts || lost ? <Shell /> : null}</ThemeProvider></DataProvider>
    </GestureHandlerRootView>
  );
}

function Shell() {
  const { ready, id } = useSession(), t = useTheme(), ins = useInsets(), under = useDock((s) => s.under);
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  const calm = t.calm || Platform.OS === 'web';
  return (
    <View style={{ flex: 1, backgroundColor: t.back, alignItems: 'center' }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, width: '100%', maxWidth: 500, ...CLIP }}>
        <SafeAreaInsetsContext.Provider value={under ? { ...ins, bottom: 0 } : ins}>
          <View style={{ flex: 1, ...CLIP }}>
            <Stack screenOptions={{ headerShown: false, animation: calm ? 'none' : 'default', contentStyle: { backgroundColor: t.back } }}>
              {/* Без аккаунта можно смотреть вещи, миры и правила. Остальное после входа. */}
              <Stack.Protected guard={!!id} redirectTo="/enter">
                <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
                <Stack.Screen name="make" options={{ presentation: 'modal' }} />
                <Stack.Screen name="talk/[id]" /><Stack.Screen name="circle/[id]" /><Stack.Screen name="people" /><Stack.Screen name="crew/[id]" /><Stack.Screen name="credits/[id]" /><Stack.Screen name="places" /><Stack.Screen name="quiet" options={{ animation: calm ? 'none' : 'fade' }} /><Stack.Screen name="place/[id]" /><Stack.Screen name="settings/index" /><Stack.Screen name="settings/world" /><Stack.Screen name="review" /><Stack.Screen name="day" /><Stack.Screen name="follow" /><Stack.Screen name="fresh" /><Stack.Screen name="vibe" /><Stack.Screen name="kin/[topic]" />
                <Stack.Screen name="report" options={{ presentation: 'modal' }} />
                <Stack.Screen name="block" options={{ presentation: 'modal' }} /><Stack.Screen name="news" /><Stack.Screen name="settings/notify" /><Stack.Screen name="settings/privacy" /><Stack.Screen name="settings/blocked" /><Stack.Screen name="settings/take" /><Stack.Screen name="settings/leave" /><Stack.Screen name="wait" />
              </Stack.Protected>
              <Stack.Protected guard={!id} redirectTo="/"><Stack.Screen name="enter" /></Stack.Protected>
              {/* Вещь на вход приносят до аккаунта и после него, поэтому экран открыт всегда. */}
              <Stack.Screen name="bring" /><Stack.Screen name="look" />
              <Stack.Screen name="invite/[code]" /><Stack.Screen name="thing/[id]" /><Stack.Screen name="path/[id]" /><Stack.Screen name="world/[handle]" /><Stack.Screen name="page/[id]" />
              <Stack.Screen name="rules" /><Stack.Screen name="privacy" /><Stack.Screen name="terms" /><Stack.Screen name="child-safety" /><Stack.Screen name="delete" />
            </Stack>
            <Slot name="app.overlay" props={{}} />
            <Gate />
            <Toast />
          </View>
        </SafeAreaInsetsContext.Provider>
        <Slot name="app.under" props={{}} />
      </View>
    </View>
  );
}
