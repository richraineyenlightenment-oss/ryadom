import { expect, it } from 'vitest';
import { rootsOf } from './rootsOf';

const none = { follow: [], known: [], mark: [], wrote: [], kept: [], topics: [], less: [], picks: [] };
it('у человека одна причина, самая сильная, и вещи, которые он привёл', () => {
  expect(rootsOf({ ...none, follow: ['a'], known: ['a', 'b'], topics: ['hum', 'hum'], picks: [{ thing_id: '1', why: 'follow', topic_id: null, author: 'a' }, { thing_id: '2', why: 'topic', topic_id: 'hum', author: 'c' }, { thing_id: '3', why: 'new', topic_id: null, author: 'd' }] }))
    .toEqual([{ kind: 'person', id: 'a', why: 'follow', things: ['1'] }, { kind: 'person', id: 'b', why: 'known', things: [] }, { kind: 'topic', id: 'hum', why: 'topic', things: ['2'] }]);
});
it('«меньше такого» видно на карте и стоит в конце', () => {
  expect(rootsOf({ ...none, follow: ['a', 'b'], less: [{ person_id: 'a', topic_id: null }, { person_id: null, topic_id: 'play' }] }).map((r) => [r.id, !!r.less])).toEqual([['b', false], ['a', true], ['play', true]]);
});
