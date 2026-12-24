// «Люди»: разговоры, свои и круги в одной вкладке. Адреса у них разные, поэтому старые ссылки работают.
import { router } from 'expo-router';
import { create } from 'zustand';
import { words } from '../i18n';
import { Slot } from '../slots';
import { Parts } from './kit';

export type PeoplePart = 'talks' | 'near' | 'circles';
/** Куда вернёт нижняя панель: туда, где человек был в «Людях» последним. */
export const usePeople = create<{ last: PeoplePart }>(() => ({ last: 'near' }));
export const usePeopleTitle = words({ uk: { title: 'Люди', near: 'Свої', talks: 'Розмови', circles: 'Кола' }, ru: { title: 'Люди', near: 'Свои', talks: 'Разговоры', circles: 'Круги' } });
export function PeopleParts({ at }: { at: PeoplePart }) {
  const t = usePeopleTitle(), go = (id: PeoplePart) => { usePeople.setState({ last: id }); router.navigate(id === 'talks' ? '/talks' : `/near?part=${id}`); };
  return <Parts label={t.title} value={at} options={[{ id: 'near', name: t.near }, { id: 'talks', name: t.talks, mark: <Slot name="tab.mark" props={{ tab: 'people' }} /> }, { id: 'circles', name: t.circles }]} onChange={go} />;
}
