/* 🛠 Small rules of the owner's screens: shares, «active», waiting firm checks, the ideas text for Claude. */
import { type FirmCheck, type Idea, type OwnerPerson } from './owner.model';

const MIN_MS = 6e4;
const DAY_MS = 864e5;
const NOW_MIN = 15;
const OLD_DAYS = 7;

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** in the app right now (≤ 15 min) */
export const onlineNow = (p: OwnerPerson, now: number) =>
  !!p.active && now - new Date(p.active).getTime() < NOW_MIN * MIN_MS;
/** not seen for a week */
export const away = (p: OwnerPerson, now: number) =>
  !p.active || now - new Date(p.active).getTime() > OLD_DAYS * DAY_MS;
/** the newest app build anyone has */
export const latestBuild = (builds: { b: number | null }[] | undefined) =>
  Math.max(0, ...(builds ?? []).map((b) => b.b ?? 0));

/** firms the owner still has to check */
export const waiting = (x: FirmCheck) => /pending|review/.test(x.status);
export function splitFirms(L: FirmCheck[]): { wait: FirmCheck[]; rest: FirmCheck[] } {
  return { wait: L.filter(waiting), rest: L.filter((x) => !waiting(x)) };
}

/** open ideas as one text to paste into a chat with Claude */
export function ideasText(
  head: string,
  list: Idea[],
  when: (iso: string) => string,
  page: (p: string) => string,
): string {
  return (
    head +
    '\n\n' +
    list
      .map(
        (x, i) =>
          i +
          1 +
          ') ' +
          x.text +
          '\n   — ' +
          (x.email ?? '') +
          ', ' +
          when(x.created_at) +
          (x.page ? ', ' + page(x.page) : ''),
      )
      .join('\n\n')
  );
}

/** «2026-12-26» → «26.12» */
export const dayMonth = (iso: string) => iso.slice(8, 10) + '.' + iso.slice(5, 7);
