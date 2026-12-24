import * as AppleAuthentication from 'expo-apple-authentication';
import { DbError } from '../db/types';
import { disk } from '../store';
import { localDb, supabase } from './client';
import { PEOPLE } from './seed';
import { useSession } from './who';

const set = (id: string | null) => useSession.setState({ id, ready: true });
const DEMO_CODE = '000000';
const PASSWORD_ERRORS: Record<string, string> = { invalid_credentials: 'bad_password', user_already_exists: 'has_account', email_exists: 'has_account', weak_password: 'weak_password', over_request_rate_limit: 'slow_down' };

export const auth = {
  /** Вызывается один раз при запуске. Возвращает отписку. */
  start(): () => void {
    if (!supabase) { disk.get('me').then(set, () => set(null)); return () => {}; }
    const { data } = supabase.auth.onAuthStateChange((_, s) => set(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  },
  /** Прислать код на почту. В подставном режиме подходит 000000. */
  async sendCode(email: string) { if (!supabase) return; const { error } = await supabase.auth.signInWithOtp({ email }); if (error) throw new DbError(error.code ?? 'other', error.message); },
  async enterCode(email: string, code: string) {
    if (!supabase) { if (code !== DEMO_CODE) throw new DbError('bad_code'); return auth.demo('fresh'); }
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' }); if (error) throw new DbError('bad_code', error.message);
  },
  /** Почта и пароль. Письмо не нужно: подтверждение почты в проекте выключено. */
  async password(email: string, password: string, fresh: boolean) {
    if (!supabase) throw new DbError('forbidden');
    const { data, error } = fresh ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new DbError(PASSWORD_ERRORS[error.code ?? ''] ?? (error.name === 'AuthRetryableFetchError' ? 'offline' : 'other'), error.message);
    if (!data.session) throw new DbError('other', 'В проекте включено подтверждение почты');
  },
  appleReady: () => AppleAuthentication.isAvailableAsync().catch(() => false),
  async apple() {
    if (!supabase) return auth.demo('fresh');
    const { identityToken } = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL] });
    if (!identityToken) throw new DbError('other');
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: identityToken }); if (error) throw new DbError(error.code ?? 'other', error.message);
  },
  /** Только подставной режим: matvey участник и модератор, fresh новичок без вещи. */
  async demo(who: keyof typeof PEOPLE) { if (!localDb) throw new DbError('forbidden'); await disk.set('me', PEOPLE[who]); set(PEOPLE[who]); },
  async signOut() { if (supabase) await supabase.auth.signOut(); else await disk.drop('me'); set(null); },
};
