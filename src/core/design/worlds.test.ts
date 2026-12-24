import { expect, it } from 'vitest';
import { flip } from '../../features/worlds/pieces';
import { PARTS, REACH, reachOf, toWorld, type Part } from './worlds';

const row = { a: '#c8693c', b: '#5d8f8a', edge: '#c8693c', name: '', fx: 'clay', font: 'pangolin', tex: 'none', shape: 20, motif: 'cup', move: 'float' }, list = (s: Iterable<string>) => [...s].sort();
it('в ленте меняются только куски, которые выбрал автор', () => { expect(list(reachOf({ reach: ['title', 'bits'] }, 0.5))).toEqual(['bits', 'title']); expect(list(reachOf({}, 0.5))).toEqual(list(REACH)); });
it('внутри открытого мира виден весь мир, даже если в ленте автор почти ничего не меняет', () => { const all = list(PARTS.filter((p) => p !== 'spot')); expect(list(reachOf({ reach: [] }, 1))).toEqual(all); expect(list(reachOf({ reach: ['title'] }, 1, 0))).toEqual(all); });
it('выбор смотрящего сильнее: тихо оставляет его кнопки, карточку и фон, нет убирает всё', () => { const most: Part[] = ['back', 'title', 'card', 'gel', 'keys', 'bar', 'bits']; expect(list(reachOf({ reach: most }, 0.5, 0.35))).toEqual(['bits', 'spot', 'title']); expect(reachOf({ reach: most }, 0.5, 0).size).toBe(0); expect(reachOf({ reach: most }, 0).size).toBe(0); });
it('незнакомые куски из новой базы пропускаются, пятно и весь фон вместе не бывают', () => { expect(toWorld({ ...row, reach: ['back', 'spot', 'sound', 'title'] }).reach).toEqual(['back', 'title']); expect(toWorld({ ...row, reach: [] }).reach).toEqual([]); expect(toWorld(row).reach).toEqual(REACH); });
it('выбор кусков: пятно меняется на весь фон, остальное не трогается', () => { expect(flip(['spot', 'title'], 'back')).toEqual(['back', 'title']); expect(flip(['back', 'title'], 'spot')).toEqual(['spot', 'title']); expect(flip(['back', 'title'], 'back')).toEqual(['title']); expect(flip(['title'], 'bits')).toEqual(['title', 'bits']); });
