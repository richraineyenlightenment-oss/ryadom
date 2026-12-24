export const LIMITS = {
  fileBytes: 12 * 1024 * 1024,
  durationMs: 60_000,
  title: 120,
  question: 240,
  text: 2000,
} as const;

export type Intent = 'share' | 'try';
export type MaterialType = 'audio' | 'text';

export interface Person { id: string; name: string }
export interface AssetRef { id: string; durationMs: number }

export interface Outcome {
  id: string;
  author: Person;
  caption: string;
  body: string;
  asset: AssetRef | null;
  anchorMs: number | null;
  createdAt: string;
}

export interface Reply extends Outcome {
  kind: 'message' | 'variant';
  outcome: Outcome | null;
}

export interface Moment {
  id: string;
  seq: number;
  roomId: string;
  author: Person;
  type: MaterialType;
  intent: Intent;
  title: string;
  caption: string;
  question: string;
  asset: AssetRef | null;
  anchorMs: number | null;
  createdAt: string;
  saved: boolean;
  replies: Reply[];
}

export interface Room { id: string; other: Person }

export interface RoomEvent {
  id: number;
  kind: 'message' | 'variant' | 'outcome';
  actor: Person;
  momentId: string;
  momentTitle: string;
  replyId: string;
  createdAt: string;
  read: boolean;
}

export interface MyFile {
  id: string;
  name: string;
  size: number;
  durationMs: number;
  createdAt: string;
  inUse: boolean;
}
