// «Зацепило»: одно нажатие, минуса нет. Метку вещи видят все, цифру только её авторы.
import { router } from 'expo-router';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { DbError } from '@/core/db/types';
import { words } from '@/core/i18n';
import type { Slots } from '@/core/slots';
import { Clear, Gel, Glass, Line, T, say, type Thing } from '@/core/ui';
import { noticeText } from '@/features/safety';

const useT = words({
  uk: { hook: 'Зачепило', first: 'Автор побачить число, але не імʼя', new: 'Нове', rising: 'Набирає', praised: 'Визнано', count: 'Зачепило людей', none: 'Поки нікого. Стрічка ще показує річ людям', shown: (n: number) => `Показів у стрічці, які йдуть у рахунок: ${n}`, only: 'Цю цифру бачать тільки автори речі', twin: 'Це та сама річ, що вже лежить у тебе', twinText: 'Покази й рахунок у них спільні', nRising: 'Твоя річ набирає', nPraised: 'Твою річ визнали люди', nText: 'Вона чіпляє частіше, ніж зазвичай' },
  ru: { hook: 'Зацепило', first: 'Автор увидит число, но не имя', new: 'Новое', rising: 'Набирает', praised: 'Признано', count: 'Зацепило людей', none: 'Пока никого. Лента ещё показывает вещь людям', shown: (n: number) => `Показов в ленте, которые идут в счёт: ${n}`, only: 'Эту цифру видят только авторы вещи', twin: 'Это та же вещь, что уже лежит у тебя', twinText: 'Показы и счёт у них общие', nRising: 'Твоя вещь набирает', nPraised: 'Твою вещь признали люди', nText: 'Она цепляет чаще, чем обычно' },
});
noticeText('stage', (_, { thing, data }) => { const t = useT.now(); return { title: `${data.stage === 'praised' ? t.nPraised : t.nRising}: «${thing}»`, text: t.nText }; });

export function HookButton({ thing }: { thing: Thing }) {
  const t = useT(), me = useMe(), my = useProfile(), on = !!useRow('feed_hooks', { owner_id: me ?? undefined, thing_id: thing.id }).data, team = useRows('thing_authors', { where: { thing_id: thing.id, ok: true } }).data;
  const act = useAct(async () => { if (my?.status !== 'member') throw new DbError('not_member'); return db.rpc('hook', { thing: thing.id }); }, (yes) => { if (yes) say(t.first); });
  if (me && (me === thing.author_id || team?.some((a) => a.profile_id === me))) return null;
  const run = me ? () => act.run() : () => router.push('/enter');
  return on ? <Clear title={t.hook} icon="check" busy={act.busy} onPress={run} /> : <Gel title={t.hook} busy={act.busy} onPress={run} />;
}
/** Слово вместо цифры. У обычной вещи ничего не пишем: плохих меток нет. */
export function StageWord({ thing }: { thing: Thing }) {
  const t = useT(), word = ({ new: t.new, rising: t.rising, praised: t.praised } as Record<string, string>)[thing.stage]; return word && thing.state === 'live' ? <T look="bold" size={14}>{word}</T> : null;
}
/** Цифра для авторов вещи. Чужому сервер её не отдаёт. */
export function ScoreCard({ thing }: Slots['thing.sections']) {
  const t = useT(), me = useMe(), s = useRpc('thing_score', { thing: thing.id }, { enabled: !!me, tables: ['feed_hooks', 'feed_scores'] }).data?.[0];
  if (!s) return null;
  return (
    <Glass style={{ gap: 8 }}>
      <T look="title">{`${t.count}: ${s.hooks}`}</T><T>{s.hooks || s.shown ? t.shown(s.shown) : t.none}</T><T look="small">{t.only}</T>
      {s.twin ? <Line title={t.twin} text={t.twinText} onPress={() => router.push(`/thing/${s.twin}`)} /> : null}
    </Glass>
  );
}
