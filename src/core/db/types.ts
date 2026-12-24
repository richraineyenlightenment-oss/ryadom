import type { Json, Optional, Tables } from './schema.gen';

export type { Json, Tables } from './schema.gen';
export * from './schema.gen';

export type Table = keyof Tables;
export type Row<T extends Table> = Tables[T];
export type NewRow<T extends Table> = Omit<Tables[T], Extract<Optional[T], keyof Tables[T]>> & Partial<Tables[T]>;

type Test<V> = V | null | { in: V[] } | { neq: V } | { gt?: V; gte?: V; lt?: V; lte?: V };
export type Where<T extends Table> = { [C in keyof Tables[T]]?: Test<NonNullable<Tables[T][C]>> };
export interface Query<T extends Table> {
  where?: Where<T>;
  /** [['created_at', 'desc']] */
  order?: [keyof Tables[T] & string, 'asc' | 'desc'][];
  limit?: number;
}

/**
 * Серверные функции. Направление добавляет свои в своём файле:
 *   declare module '@/core/db/types' { interface Rpcs { today: { args: { day: string }; result: string[] } } }
 */
export interface Rpcs {
  start_talk: { args: { thing: string; first?: string }; result: string };
  answer_talk: { args: { talk: string; yes: boolean }; result: null };
  standing: { args: { person: string }; result: Standing };
  known_people: { args: Record<string, never>; result: string[] };
  apply_with: { args: { thing: string }; result: null };
  review_entry: { args: { person: string; yes: boolean; words: string }; result: null };
}
/** looking: ещё не начал. first: первые принятые вещи. maker: делает постоянно. */
export type Standing = 'looking' | 'first' | 'maker';
export type RpcName = keyof Rpcs;

export interface Change<T extends Table = Table> { table: T; type: 'insert' | 'update' | 'delete'; row: Partial<Row<T>> }

/** Одинаковый доступ к данным для подставного и настоящего режима. */
export interface Db {
  mode: 'local' | 'supabase';
  list<T extends Table>(table: T, query?: Query<T>): Promise<Row<T>[]>;
  /** Первая подходящая строка или null. */
  one<T extends Table>(table: T, where: Where<T>): Promise<Row<T> | null>;
  insert<T extends Table>(table: T, row: NewRow<T>): Promise<Row<T>>;
  /** Вставить или заменить по первичному ключу. */
  put<T extends Table>(table: T, row: NewRow<T>): Promise<Row<T>>;
  update<T extends Table>(table: T, where: Where<T>, patch: Partial<Row<T>>): Promise<Row<T>[]>;
  remove<T extends Table>(table: T, where: Where<T>): Promise<void>;
  rpc<N extends RpcName>(name: N, args: Rpcs[N]['args']): Promise<Rpcs[N]['result']>;
  /** Живые изменения с сервера. where — не больше одного равенства. Возвращает отписку. */
  watch<T extends Table>(table: T, where: Where<T>, on: (change: Change<T>) => void): () => void;
  /** Любое изменение, сделанное этим приложением. Хуки сами обновляют по нему экраны. */
  onChange(on: (table: Table) => void): () => void;
}

/** code — короткий ключ вроде not_member. Текст для человека берётся из словаря, а не отсюда. */
export class DbError extends Error {
  constructor(readonly code: string, message = code) { super(message); this.name = 'DbError'; }
}

export type { Json as JsonValue };
