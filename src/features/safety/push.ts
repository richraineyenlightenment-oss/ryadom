// Адрес телефона для уведомлений. Сам сервер решает, когда слать: одно в день, в выбранное время.
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import type * as N from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { LOCAL } from '@/core/config';
import { db } from '@/core/data/client';
import { disk } from '@/core/store';

export type Allowed = 'yes' | 'no' | 'ask' | 'never';
// В Expo Go на Android уведомлений с сервера нет, и сама загрузка модуля там ругается.
const load = (): typeof N | null => (Platform.OS === 'android' && isRunningInExpoGo() ? null : (require('expo-notifications') as typeof N));
export async function allowed(): Promise<Allowed> { const n = load(); if (!n) return 'never'; const p = await n.getPermissionsAsync(); return p.granted ? 'yes' : p.canAskAgain ? 'ask' : 'no'; }
export async function askPush(): Promise<Allowed> {
  const n = load(); if (!n) return 'never';
  // Android спрашивает разрешение только после того, как создан канал.
  if (Platform.OS === 'android') await n.setNotificationChannelAsync('default', { name: 'Coherence', importance: n.AndroidImportance.DEFAULT });
  const p = await n.requestPermissionsAsync(); if (p.granted) await register(); return p.granted ? 'yes' : p.canAskAgain ? 'ask' : 'no';
}
/** Обновить адрес при запуске. Без разрешения ничего не делает и не спрашивает. */
export async function register() {
  const n = load(), projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined; if (!n || LOCAL || !projectId || (await allowed()) !== 'yes') return;
  const { data } = await n.getExpoPushTokenAsync({ projectId }); await db.rpc('add_device', { token: data }); await disk.set('push', data);
}
/** Перед выходом: чужие уведомления на этот телефон больше не придут. */
export async function forget() { const token = await disk.get('push'); if (!token || LOCAL) return; await db.rpc('drop_device', { token }); await disk.drop('push'); }
export const openPhoneSettings = () => { void Linking.openSettings(); };
/** Нажали на уведомление: куда идти. */
export function onTap(go: (url: string) => void): () => void {
  const n = load(); if (!n) return () => {};
  const take = (r: N.NotificationResponse | null) => { const url = r?.notification.request.content.data?.url; if (typeof url === 'string' && /^\/[a-z]/.test(url)) go(url); };
  const last = n.getLastNotificationResponse(); if (last) { take(last); n.clearLastNotificationResponse(); }
  const s = n.addNotificationResponseReceivedListener(take); return () => s.remove();
}
