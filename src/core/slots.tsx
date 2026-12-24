// Места, куда одно направление вставляет своё в экран другого, не трогая чужих файлов.
import { type ComponentType } from 'react';
import type { Row } from './db/types';

export interface Slots {
  /** Тело вещи вместо картинки. when решает, чья это вещь (музыка берёт kind = sound). */
  'thing.body': { thing: Row<'things'>; files: Row<'thing_files'>[]; large: boolean; /** Сколько точек по высоте есть. Выше рисовать нельзя: ляжет на соседей. */ room?: number };
  /** Кнопки под вещью. */
  'thing.actions': { thing: Row<'things'> };
  /** Блоки под вещью: ответы, пометки. */
  'thing.sections': { thing: Row<'things'>; files: Row<'thing_files'>[] };
  /** Изнанка вещи: титры, путь, версии. */
  'thing.back': { thing: Row<'things'>; files: Row<'thing_files'>[] };
  /** Меню вещи: пожаловаться, скрыть. */
  'thing.menu': { thing: Row<'things'>; close: () => void };
  /** Поля в «Положить». save: что записать, когда вещь уже сохранена; повтор с тем же id заменяет прежнее, null убирает. Может вызваться дважды при плохой связи, поэтому запись не должна двоить. */
  'make.fields': { thing: Row<'things'> | null; kind: Row<'things'>['kind']; /** Человек раскрыл «Ещё»: всё необязательное показывай только тогда. */ more: boolean; save: (id: string, fn: ((thing: string) => Promise<void>) | null) => void };
  /** Кнопки в карточке чужого мира, под «Взять след». */
  'world.actions': { profile: Row<'profiles'> };
  /** Блоки в чужом мире и меню человека. */
  'world.sections': { profile: Row<'profiles'> };
  'world.menu': { profile: Row<'profiles'>; close: () => void };
  /** Блоки в «Я» и строки в настройках. */
  'me.sections': { profile: Row<'profiles'>; /** Где в «Я»: top видно всегда, mine свои вещи, kept сохранённое, world свой мир. */ part: 'top' | 'mine' | 'kept' | 'world' };
  'settings.rows': Record<string, never>;
  /** Верх раздела «Рядом» и «Разговоры». */
  'circles.top': Record<string, never>;
  'talks.top': Record<string, never>;
  /** Чужой мир за содержимым экрана. Рисуют «Миры». */
  'world.back': Record<string, never>;
  /** Название экрана живыми буквами, как на входе. w: сколько места, h: кегль. */
  'app.title': { text: string; w: number; h: number };
  /** Точка «есть новое» на вкладке. */
  'tab.mark': { tab: 'people' | 'me' };
  /** Поверх всего приложения: мини-плеер. */
  'app.overlay': Record<string, never>;
  /** Полоса под экранами: они становятся ниже, и ничего не закрыто. */
  'app.under': Record<string, never>;
}
type Entry<K extends keyof Slots> = { id: string; order: number; Component: ComponentType<Slots[K]>; when?: (p: Slots[K]) => boolean };
const all = new Map<string, Entry<any>[]>();

/** Вызывать в index.ts своего направления. Повтор с тем же id заменяет прежнее, поэтому быстрая перезагрузка не двоит. */
export function fillSlot<K extends keyof Slots>(slot: K, id: string, Component: ComponentType<Slots[K]>, o: { order?: number; when?: (p: Slots[K]) => boolean } = {}) {
  all.set(slot, [...(all.get(slot) ?? []).filter((e) => e.id !== id), { id, Component, order: o.order ?? 50, when: o.when }].sort((a, b) => a.order - b.order));
}
export const slotFilled = <K extends keyof Slots>(slot: K, props: Slots[K]) => (all.get(slot) ?? []).some((e) => !e.when || e.when(props));
/** only: показать первое подходящее, а не все. */
export function Slot<K extends keyof Slots>({ name, props, only }: { name: K; props: Slots[K]; only?: boolean }) {
  const list = (all.get(name) ?? []).filter((e) => !e.when || e.when(props));
  return <>{(only ? list.slice(0, 1) : list).map((e) => <e.Component key={e.id} {...props} />)}</>;
}
