/* 🔗 What the app reads from addresses and notifications at start: Google sign-in, invite codes, push taps. */

/** «tbtransport://join/7FXY2A» or «…/join.html#7FXY2A» → the group code (the same rule as the old app) */
export function joinCodeOf(url: string | null | undefined): string {
  const m = /(?:^tbtransport:\/\/join\/|\/join\.html#)([2-9A-FXY]{6})(?![A-Z0-9])/i.exec(
    String(url ?? ''),
  );
  return m ? m[1].toUpperCase() : '';
}

/** «#access_token=…&refresh_token=…» after Google or an e-mail link → both tokens, or null */
export function oauthOf(
  hash: string | null | undefined,
): { access_token: string; refresh_token: string } | null {
  const h = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const a = h.get('access_token'),
    r = h.get('refresh_token');
  return a && r ? { access_token: a, refresh_token: r } : null;
}

/** «?ref=1a2b3c4d» – the start of the inviting user's id */
export function refOf(search: string): string {
  const r = new URLSearchParams(search).get('ref');
  return r && /^[0-9a-f]{8}$/.test(r) ? r : '';
}

export interface PushData {
  kind?: string;
  what?: string;
  version?: string;
}
export type PushGo = { route: string; view?: 'board' | 'mine' } | { update: number } | null;
/** where a tapped notification leads (as the old app): ideas, firm checks, profile, loads board or «mine», a new APK */
export function pushGo(d: PushData): PushGo {
  if (d.kind === 'feedback') return { route: '/cabinet/inbox' };
  if (d.kind === 'update') return { update: parseInt(String(d.version ?? ''), 10) || 0 };
  if (d.kind === 'docs') return { route: '/trips' };
  if (d.kind !== 'load') return null;
  if (d.what === 'firm') return { route: '/cabinet/firms' };
  if (d.what === 'doc_exp' || d.what === 'firm_no') return { route: '/cabinet/firm' };
  return {
    route: '/loads',
    view: /^(offer|alert|counter|bid)$/.test(d.what ?? '') ? 'board' : 'mine',
  };
}

/** a new version on the website: reload once, unless this page is that version already or a test build */
export const shouldReload = (mine: string, site: string, reloadedFor: string | null): boolean =>
  !!mine && mine !== 'dev' && !!site && site !== mine && reloadedFor !== site;

/** what an e-mail link brought (reset.html: «?code=…» or «#access_token=…&type=recovery», or an error) */
export interface MailLink {
  tokens: { access_token: string; refresh_token: string } | null;
  code: string;
  recovery: boolean;
  error: string;
}
export function mailLinkOf(saved: string | null | undefined): MailLink {
  const s = String(saved ?? ''),
    i = s.indexOf('#');
  const search = new URLSearchParams(i < 0 ? s : s.slice(0, i)),
    hash = new URLSearchParams(i < 0 ? '' : s.slice(i + 1));
  const get = (k: string): string => hash.get(k) ?? search.get(k) ?? '';
  return {
    tokens: oauthOf(i < 0 ? '' : s.slice(i)),
    code: search.get('code') ?? '',
    recovery: get('type') === 'recovery',
    error: get('error_description'),
  };
}
