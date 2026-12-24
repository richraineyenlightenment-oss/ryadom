// Ключи входа. В телефоне лежат в защищённом хранилище по частям: одна запись там не больше 2 КБ.
import * as SecureStore from 'expo-secure-store';

const SIZE = 1800, name = (key: string, i: number | 'n') => `${key.replace(/[^\w.-]/g, '_')}.${i}`;
export const secure = {
  async getItem(key: string) {
    const n = Number(await SecureStore.getItemAsync(name(key, 'n'))); if (!n) return null;
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(name(key, i))));
    return parts.some((p) => p === null) ? null : parts.join('');
  },
  async setItem(key: string, value: string) {
    const parts = value.match(new RegExp(`[\\s\\S]{1,${SIZE}}`, 'g')) ?? [], was = Number(await SecureStore.getItemAsync(name(key, 'n')));
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(name(key, i), p)));
    await SecureStore.setItemAsync(name(key, 'n'), String(parts.length));
    for (let i = parts.length; i < was; i++) await SecureStore.deleteItemAsync(name(key, i));
  },
  async removeItem(key: string) {
    const n = Number(await SecureStore.getItemAsync(name(key, 'n'))); await SecureStore.deleteItemAsync(name(key, 'n'));
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(name(key, i));
  },
};
