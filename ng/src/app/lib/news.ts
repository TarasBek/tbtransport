/* 🆕 «What's new» after an update: shown once, only what the user has not seen yet (same key as the old app,
   tb_news_seen). Each entry is a list of translation keys. Plain functions (no Angular). */
export interface News {
  /** a day and a letter, newest first: «2026-12-26a» */
  id: string;
  /** for dispatchers (they see only these) */
  logist?: boolean;
  items: string[];
}

export const NEWS: News[] = [
  { id: '2026-12-26a', items: ['news.ng.look', 'news.ng.view', 'news.ng.login'] },
  { id: '2026-12-26b', logist: true, items: ['news.ng.look', 'news.ng.login'] },
];

/** what to show: the entries newer than the last one seen, for this role; [] when nothing is new */
export function freshNews(list: readonly News[], seen: string | null, logist: boolean): News[] {
  const mine = list.filter((n) => !!n.logist === logist);
  if (!seen) return mine;
  const i = mine.findIndex((n) => n.id === seen);
  return i < 0 ? mine.filter((n) => n.id > seen) : mine.slice(0, i);
}
