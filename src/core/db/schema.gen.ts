// Собрано из supabase/migrations командой npm run db:types. Руками не править.
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };

export type MemberStatus = 'newcomer' | 'applied' | 'member' | 'suspended';
export type ReportReason = 'stolen' | 'abuse' | 'nude' | 'intimate' | 'child' | 'violence' | 'place' | 'spam' | 'ai' | 'harm' | 'other';
export type TalkKind = 'direct' | 'circle';
export type TalkState = 'asked' | 'open' | 'closed';
export type ThingKind = 'work' | 'sound' | 'idea' | 'meet';
export type ThingState = 'draft' | 'entry' | 'live' | 'hidden';
export type ThingWant = 'show' | 'look' | 'together' | 'give';
export type WorldPart = 'color' | 'font' | 'tex' | 'shape' | 'move' | 'sound';

export interface Tables {
  accounts: {
    id: string;
    locale: string;
    age_ok_at: string | null;
    rules_ok_at: string | null;
    immune: boolean;
    notify_at: string;
    timezone: string;
    settings: Json;
  };
  blocks: {
    owner_id: string;
    blocked_id: string;
    created_at: string;
  };
  decisions: {
    id: string;
    moderator_id: string;
    about_id: string | null;
    about_name: string;
    kind: string;
    target_id: string;
    title: string;
    action: string;
    rule: ReportReason;
    words: string;
    until: string | null;
    created_at: string;
    appeal_words: string | null;
    appeal_at: string | null;
    appeal_by: string | null;
    appeal_yes: boolean | null;
    appeal_reply: string | null;
    appeal_done_at: string | null;
  };
  held: {
    kind: string;
    target_id: string;
    was: string;
    created_at: string;
  };
  marks: {
    owner_id: string;
    part: WorldPart;
    from_id: string;
    thing_id: string | null;
    created_at: string;
  };
  messages: {
    id: string;
    talk_id: string;
    author_id: string;
    kind: string;
    body: string;
    file: Json | null;
    ref_id: string | null;
    created_at: string;
    edited_at: string | null;
    gone_at: string | null;
  };
  moderators: {
    id: string;
  };
  notices: {
    id: string;
    owner_id: string;
    kind: string;
    from_id: string | null;
    thing_id: string | null;
    data: Json;
    created_at: string;
    seen_at: string | null;
  };
  profile_topics: {
    profile_id: string;
    topic_id: string;
    makes: boolean;
  };
  profiles: {
    id: string;
    handle: string;
    name: string;
    city: string;
    can: string;
    near: string;
    focus: string;
    takes_orders: boolean;
    status: MemberStatus;
    created_at: string;
  };
  replies: {
    id: string;
    thing_id: string;
    author_id: string;
    body: string;
    anchor: Json | null;
    drawing: Json | null;
    helped: boolean;
    created_at: string;
  };
  reports: {
    id: string;
    kind: string;
    target_id: string;
    about_id: string | null;
    reporter_id: string | null;
    reason: ReportReason;
    words: string;
    urgency: number;
    snapshot: Json;
    hidden: boolean;
    state: string;
    decision_id: string | null;
    created_at: string;
  };
  saves: {
    owner_id: string;
    thing_id: string;
    created_at: string;
  };
  suspensions: {
    id: string;
    was: MemberStatus;
    until: string | null;
    decision_id: string | null;
    created_at: string;
  };
  talk_members: {
    talk_id: string;
    profile_id: string;
    accepted: boolean;
    read_at: string | null;
    joined_at: string;
  };
  talks: {
    id: string;
    kind: TalkKind;
    state: TalkState;
    thing_id: string | null;
    created_by: string | null;
    created_at: string;
    last_at: string;
  };
  thing_authors: {
    thing_id: string;
    profile_id: string;
    part: string;
    ok: boolean;
  };
  thing_files: {
    id: string;
    thing_id: string;
    kind: string;
    path: string;
    thumb_path: string | null;
    label: string;
    sort: number;
    width: number | null;
    height: number | null;
    seconds: number | null;
    bytes: number | null;
    meta: Json;
    created_at: string;
  };
  thing_labels: {
    thing_id: string;
    label: string;
  };
  thing_topics: {
    thing_id: string;
    topic_id: string;
  };
  things: {
    id: string;
    author_id: string;
    kind: ThingKind;
    state: ThingState;
    want: ThingWant;
    title: string;
    craft: string;
    body: string;
    how: string;
    tools: string;
    question: string;
    from_thing_id: string | null;
    poster: string | null;
    created_at: string;
    live_at: string | null;
  };
  topics: {
    id: string;
    name_uk: string;
    name_ru: string;
    sort: number;
  };
  worlds: {
    id: string;
    a: string;
    b: string;
    edge: string;
    name: string;
    fx: string;
    font: string;
    tex: string;
    shape: number;
    motif: string;
    move: string;
    extra: Json;
    sound_thing_id: string | null;
    poster_path: string | null;
    updated_at: string;
  };
}

/** Столбцы, которые можно не передавать при вставке. */
export interface Optional {
  accounts: 'locale' | 'age_ok_at' | 'rules_ok_at' | 'immune' | 'notify_at' | 'timezone' | 'settings';
  blocks: 'owner_id' | 'created_at';
  decisions: 'id' | 'about_id' | 'about_name' | 'title' | 'words' | 'until' | 'created_at' | 'appeal_words' | 'appeal_at' | 'appeal_by' | 'appeal_yes' | 'appeal_reply' | 'appeal_done_at';
  held: 'was' | 'created_at';
  marks: 'owner_id' | 'thing_id' | 'created_at';
  messages: 'id' | 'author_id' | 'kind' | 'body' | 'file' | 'ref_id' | 'created_at' | 'edited_at' | 'gone_at';
  moderators: never;
  notices: 'id' | 'from_id' | 'thing_id' | 'data' | 'created_at' | 'seen_at';
  profile_topics: 'profile_id' | 'makes';
  profiles: 'city' | 'can' | 'near' | 'focus' | 'takes_orders' | 'status' | 'created_at';
  replies: 'id' | 'author_id' | 'body' | 'anchor' | 'drawing' | 'helped' | 'created_at';
  reports: 'id' | 'about_id' | 'reporter_id' | 'words' | 'urgency' | 'snapshot' | 'hidden' | 'state' | 'decision_id' | 'created_at';
  saves: 'owner_id' | 'created_at';
  suspensions: 'was' | 'until' | 'decision_id' | 'created_at';
  talk_members: 'accepted' | 'read_at' | 'joined_at';
  talks: 'id' | 'kind' | 'state' | 'thing_id' | 'created_by' | 'created_at' | 'last_at';
  thing_authors: 'part' | 'ok';
  thing_files: 'id' | 'kind' | 'thumb_path' | 'label' | 'sort' | 'width' | 'height' | 'seconds' | 'bytes' | 'meta' | 'created_at';
  thing_labels: never;
  thing_topics: never;
  things: 'id' | 'author_id' | 'kind' | 'state' | 'want' | 'craft' | 'body' | 'how' | 'tools' | 'question' | 'from_thing_id' | 'poster' | 'created_at' | 'live_at';
  topics: 'sort';
  worlds: 'a' | 'b' | 'edge' | 'name' | 'fx' | 'font' | 'tex' | 'shape' | 'motif' | 'move' | 'extra' | 'sound_thing_id' | 'poster_path' | 'updated_at';
}

export type Default = 'now' | 'uuid' | 'me' | { value: Json };
export const SCHEMA: { [T in keyof Tables]: { key: (keyof Tables[T] & string)[]; columns: (keyof Tables[T] & string)[]; defaults: Partial<Record<keyof Tables[T], Default>> } } = {
  accounts: {
    key: ['id'],
    columns: ['id', 'locale', 'age_ok_at', 'rules_ok_at', 'immune', 'notify_at', 'timezone', 'settings'],
    defaults: { locale: { value: "uk" }, immune: { value: false }, notify_at: { value: "19:00:00" }, timezone: { value: "Europe/Kyiv" }, settings: { value: {} } },
  },
  blocks: {
    key: ['owner_id', 'blocked_id'],
    columns: ['owner_id', 'blocked_id', 'created_at'],
    defaults: { owner_id: 'me', created_at: 'now' },
  },
  decisions: {
    key: ['id'],
    columns: ['id', 'moderator_id', 'about_id', 'about_name', 'kind', 'target_id', 'title', 'action', 'rule', 'words', 'until', 'created_at', 'appeal_words', 'appeal_at', 'appeal_by', 'appeal_yes', 'appeal_reply', 'appeal_done_at'],
    defaults: { id: 'uuid', about_name: { value: "" }, title: { value: "" }, words: { value: "" }, created_at: 'now' },
  },
  held: {
    key: ['kind', 'target_id'],
    columns: ['kind', 'target_id', 'was', 'created_at'],
    defaults: { was: { value: "" }, created_at: 'now' },
  },
  marks: {
    key: ['owner_id', 'part'],
    columns: ['owner_id', 'part', 'from_id', 'thing_id', 'created_at'],
    defaults: { owner_id: 'me', created_at: 'now' },
  },
  messages: {
    key: ['id'],
    columns: ['id', 'talk_id', 'author_id', 'kind', 'body', 'file', 'ref_id', 'created_at', 'edited_at', 'gone_at'],
    defaults: { id: 'uuid', author_id: 'me', kind: { value: "text" }, body: { value: "" }, created_at: 'now' },
  },
  moderators: {
    key: ['id'],
    columns: ['id'],
    defaults: {  },
  },
  notices: {
    key: ['id'],
    columns: ['id', 'owner_id', 'kind', 'from_id', 'thing_id', 'data', 'created_at', 'seen_at'],
    defaults: { id: 'uuid', data: { value: {} }, created_at: 'now' },
  },
  profile_topics: {
    key: ['profile_id', 'topic_id'],
    columns: ['profile_id', 'topic_id', 'makes'],
    defaults: { profile_id: 'me', makes: { value: false } },
  },
  profiles: {
    key: ['id'],
    columns: ['id', 'handle', 'name', 'city', 'can', 'near', 'focus', 'takes_orders', 'status', 'created_at'],
    defaults: { city: { value: "" }, can: { value: "" }, near: { value: "" }, focus: { value: "" }, takes_orders: { value: false }, status: { value: "newcomer" }, created_at: 'now' },
  },
  replies: {
    key: ['id'],
    columns: ['id', 'thing_id', 'author_id', 'body', 'anchor', 'drawing', 'helped', 'created_at'],
    defaults: { id: 'uuid', author_id: 'me', body: { value: "" }, helped: { value: false }, created_at: 'now' },
  },
  reports: {
    key: ['id'],
    columns: ['id', 'kind', 'target_id', 'about_id', 'reporter_id', 'reason', 'words', 'urgency', 'snapshot', 'hidden', 'state', 'decision_id', 'created_at'],
    defaults: { id: 'uuid', words: { value: "" }, urgency: { value: 3 }, snapshot: { value: {} }, hidden: { value: false }, state: { value: "open" }, created_at: 'now' },
  },
  saves: {
    key: ['owner_id', 'thing_id'],
    columns: ['owner_id', 'thing_id', 'created_at'],
    defaults: { owner_id: 'me', created_at: 'now' },
  },
  suspensions: {
    key: ['id'],
    columns: ['id', 'was', 'until', 'decision_id', 'created_at'],
    defaults: { was: { value: "member" }, created_at: 'now' },
  },
  talk_members: {
    key: ['talk_id', 'profile_id'],
    columns: ['talk_id', 'profile_id', 'accepted', 'read_at', 'joined_at'],
    defaults: { accepted: { value: false }, joined_at: 'now' },
  },
  talks: {
    key: ['id'],
    columns: ['id', 'kind', 'state', 'thing_id', 'created_by', 'created_at', 'last_at'],
    defaults: { id: 'uuid', kind: { value: "direct" }, state: { value: "asked" }, created_by: 'me', created_at: 'now', last_at: 'now' },
  },
  thing_authors: {
    key: ['thing_id', 'profile_id'],
    columns: ['thing_id', 'profile_id', 'part', 'ok'],
    defaults: { part: { value: "" }, ok: { value: false } },
  },
  thing_files: {
    key: ['id'],
    columns: ['id', 'thing_id', 'kind', 'path', 'thumb_path', 'label', 'sort', 'width', 'height', 'seconds', 'bytes', 'meta', 'created_at'],
    defaults: { id: 'uuid', kind: { value: "image" }, label: { value: "" }, sort: { value: 0 }, meta: { value: {} }, created_at: 'now' },
  },
  thing_labels: {
    key: ['thing_id', 'label'],
    columns: ['thing_id', 'label'],
    defaults: {  },
  },
  thing_topics: {
    key: ['thing_id', 'topic_id'],
    columns: ['thing_id', 'topic_id'],
    defaults: {  },
  },
  things: {
    key: ['id'],
    columns: ['id', 'author_id', 'kind', 'state', 'want', 'title', 'craft', 'body', 'how', 'tools', 'question', 'from_thing_id', 'poster', 'created_at', 'live_at'],
    defaults: { id: 'uuid', author_id: 'me', kind: { value: "work" }, state: { value: "draft" }, want: { value: "show" }, craft: { value: "" }, body: { value: "" }, how: { value: "" }, tools: { value: "" }, question: { value: "" }, created_at: 'now' },
  },
  topics: {
    key: ['id'],
    columns: ['id', 'name_uk', 'name_ru', 'sort'],
    defaults: { sort: { value: 0 } },
  },
  worlds: {
    key: ['id'],
    columns: ['id', 'a', 'b', 'edge', 'name', 'fx', 'font', 'tex', 'shape', 'motif', 'move', 'extra', 'sound_thing_id', 'poster_path', 'updated_at'],
    defaults: { a: { value: "#1f8dff" }, b: { value: "#c9ff1f" }, edge: { value: "#1f8dff" }, name: { value: "" }, fx: { value: "stamp" }, font: { value: "commissioner" }, tex: { value: "none" }, shape: { value: 26 }, motif: { value: "drop" }, move: { value: "float" }, extra: { value: {} }, updated_at: 'now' },
  },
};
