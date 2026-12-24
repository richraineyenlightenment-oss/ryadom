// Связи между людьми. Метки приватны: наружу отдаём только то, что человек вправе видеть сам.
import { fillSlot } from '@/core/slots';
import { noticeText } from '@/features/safety';
import './local';
import { PeopleBlock } from './People';
import { InspireUnder, TieCard } from './TieCard';
import { useT } from './words';

fillSlot('circles.top', 'ties', PeopleBlock, { order: 10 });
fillSlot('world.actions', 'ties', TieCard, { order: 10 });
fillSlot('thing.actions', 'ties', InspireUnder, { order: 60, when: (p) => p.thing.state === 'live' });

type Data = { crew?: string; title?: string; tie?: 'learn' | 'teach' | 'together'; talk?: string };
const say = (kind: string, make: (t: ReturnType<typeof useT.now>, name: string, d: Data) => { title: string; text?: string; to?: string | null }) => noticeText(kind, (_, { name, data }) => make(useT.now(), name, data as Data));
say('friend_ask', (t, n) => ({ title: t.askFriend(n), to: '/people?part=friend' }));
say('friend_yes', (t, n) => ({ title: t.nFriendYes(n), to: '/people?part=friend' }));
say('inspires', (t, n) => ({ title: t.nInspires(n), to: '/people?part=audience' }));
say('match', (t, n, d) => ({ title: t.nMatch(n), text: d.tie === 'learn' ? t.nLearn : d.tie === 'teach' ? t.nTeach : t.nTogether, to: `/people?part=${d.tie === 'together' ? 'together' : 'learn'}` }));
say('crew_ask', (t, n, d) => ({ title: t.askCrew(n, d.title ?? ''), to: d.crew ? `/crew/${d.crew}` : null }));
say('crew_yes', (t, n, d) => ({ title: t.nCrewYes(n, d.title ?? ''), to: d.crew ? `/crew/${d.crew}` : null }));
say('message', (t, n, d) => ({ title: t.nMessage(n), to: d.talk ? `/talk/${d.talk}` : null }));

export { CrewPage } from './Crew';
export { PeoplePage } from './People';
/** Кнопка подписки: <InspireButton person={id} />. Сама прячется там, где подписываться нельзя. */
export { InspireButton } from './TieCard';
/** Экранам: мои связи со всеми или с одним человеком, команды, чья это комната. */
export { useCrewOfTalk, useCrews, useMates, useTie, useTies } from './data';
/** Подставному серверу: на кого подписан вошедший, его подтверждённые друзья, кто делал вещь. */
export { followed, friends, onTeam } from './local';
