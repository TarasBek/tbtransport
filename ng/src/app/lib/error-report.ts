/* 🐞 What the app owner gets to know about an error: the message, the screen, the place in the code. Never what the
   user typed: e-mails, long numbers, addresses' parameters and refused values are cut out. */
export interface ErrorReport {
  msg: string;
  page: string;
  stack: string;
}
const MSG_MAX = 300;
const STACK_LINES = 6;
/** raised on purpose by the database («load already taken»), or noise of the browser */
const REFUSED = 'P0001';
const NOISE = /ResizeObserver loop|^Script error\.?$|AbortError/i;

const clean = (s: string): string =>
  s
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<e-mail>')
    .replace(/: ".*"/g, ': "…"')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '<id>')
    .replace(/\d{5,}/g, '#');

/** «#/loads/3f2a…?x=1» → «/loads/<id>» */
export const pageOf = (hash: string): string =>
  clean(hash.replace(/^#/, '').split('?')[0]).replace(/\/[A-Z0-9]{6,}(?=\/|$)/g, '/<id>') || '/';

/** null = nothing the owner could fix */
export function reportOf(e: unknown, hash: string): ErrorReport | null {
  const o = (e ?? {}) as { message?: string; code?: string; name?: string; stack?: string };
  if (o.code === REFUSED) return null;
  const msg = [o.code, o.message ?? (typeof e === 'string' ? e : o.name)].filter(Boolean).join(' ');
  if (!msg || NOISE.test(msg) || o.name === 'AbortError') return null;
  const stack = (o.stack ?? '')
    .split('\n')
    .filter((l) => /^\s*at |@/.test(l))
    .slice(0, STACK_LINES)
    .map((l) => clean(l.trim()))
    .join('\n');
  return { msg: clean(msg).slice(0, MSG_MAX), page: pageOf(hash), stack };
}

const OS: [RegExp, string][] = [
  [/Android ([\d.]+)/, 'Android'],
  [/iPhone OS (\d+)/, 'iPhone'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
];
/** «Android 14 · app · Chrome 130» */
export function deviceOf(ua: string): string {
  const os = OS.find(([re]) => re.test(ua)),
    v = os?.[0].exec(ua)?.[1] ?? '',
    chrome = /Chrome\/(\d+)/.exec(ua)?.[1];
  return [
    os ? (os[1] + ' ' + v).trim() : '',
    /; wv\)/.test(ua) ? 'app' : '',
    chrome ? 'Chrome ' + chrome : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** a line of the owner's list: the same error of several users together */
export interface AppError extends ErrorReport {
  sig: string;
  n: number;
  first_at: string;
  last_at: string;
  ver: string;
  device: string;
  who: string[];
}
/** all errors as one text to paste into a chat with Claude */
export const errorsText = (head: string, list: AppError[]): string =>
  [
    head,
    ...list.map(
      (x, i) =>
        `${i + 1}) ${x.msg}\n   ${x.page} · ${x.n}× · ${x.who.length} users · ${x.last_at.slice(0, 16)} · ${x.ver} · ${x.device}` +
        (x.stack ? '\n   ' + x.stack.replace(/\n/g, '\n   ') : ''),
    ),
  ].join('\n\n');
