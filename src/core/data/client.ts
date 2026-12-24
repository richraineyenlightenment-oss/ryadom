// Один вход к данным. Экран не знает, подставной сервер или настоящий.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { LOCAL, SUPABASE } from '../config';
import { createLocalDb } from '../db/local';
import { createSupabaseDb } from '../db/supabase';
import { disk } from '../store';
import { secure } from './secure';
import { seed } from './seed';
import { useSession } from './who';

export const supabase: SupabaseClient | null = LOCAL ? null : createClient(SUPABASE.url, SUPABASE.key, {
  auth: { storage: secure, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web' },
});
// Имя памяти зависит от примеров: поменялись примеры, старая память не мешает. Времена в них относительные, их не считаем.
const mark = (text: string) => { let h = 7; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const SEED = LOCAL ? `db-${mark(JSON.stringify(seed()).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, ''))}` : '';
export const localDb = LOCAL ? createLocalDb({ seed, me: () => useSession.getState().id, store: { load: () => disk.get(SEED), save: (t) => disk.set(SEED, t) } }) : null;
// Страницу закрыли или приложение свернули сразу после нажатия: сделанное не теряется.
if (localDb && Platform.OS === 'web') globalThis.addEventListener?.('pagehide', localDb.flush);
else if (localDb) AppState.addEventListener('change', (s) => { if (s !== 'active') localDb.flush(); });
export const db = localDb ?? createSupabaseDb(supabase!);
