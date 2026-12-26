/* Rows of the owner's statistics (translated labels + numbers). */
import { type I18n } from '../../core/i18n';
import { pct } from '../../lib/owner';
import { type OwnerStats } from '../../lib/owner.model';
import { type Bar } from '../../shared/bar-chart/bar-chart';

export function funnel(i18n: I18n, s: OwnerStats | null): Bar[] {
  if (!s) return [];
  const t = s.totals,
    used = (s.people ?? []).filter((p) => p.trips || p.expenses || p.posted).length;
  const rows: [string, number][] = [
    ['own.f.signed', t.users],
    ['own.f.confirmed', t.confirmed],
    ['own.f.used', used],
    ['own.f.push', t.u_push],
    ['own.f.week', t.act7],
  ];
  return rows.map(([k, n]) => ({
    label: i18n.t(k),
    value: n,
    text: n + ' · ' + pct(n, t.users) + ' %',
  }));
}

export function features(i18n: I18n, s: OwnerStats | null): Bar[] {
  if (!s) return [];
  const t = s.totals;
  const rows: [string, number][] = [
    ['own.u.trips', t.u_trips],
    ['own.u.exp', t.u_exp],
    ['own.u.status', t.u_status],
    ['own.u.groups', t.u_groups],
    ['own.u.loads', t.u_loads],
    ['own.u.push', t.u_push],
  ];
  return rows
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => ({
      label: i18n.t(k),
      value: n,
      text: i18n.t('own.ofUsers', { n, all: t.users }),
    }));
}

export function loadRows(i18n: I18n, s: OwnerStats | null): [string, string][] {
  if (!s) return [];
  const L = s.loads,
    t = s.totals;
  return [
    ['own.l.total', String(L.total)],
    ['own.l.open', String(L.open)],
    ['own.l.active', String(L.active)],
    ['own.l.delivered', L.delivered + (L.total ? ' · ' + pct(L.delivered, L.total) + ' %' : '')],
    ['own.l.cancelled', String(L.cancelled)],
    ['own.l.bids', String(L.bids)],
    ['own.l.ratings', L.ratings + (L.stars ? ' · ⭐ ' + L.stars : '')],
    ['own.l.roles', t.drivers + ' / ' + t.logists],
  ].map(([k, v]) => [i18n.t(k), v]);
}

export function dataRows(i18n: I18n, s: OwnerStats | null): [string, string][] {
  if (!s) return [];
  const t = s.totals;
  return [
    ['own.d.trips', String(t.trips ?? 0)],
    ['own.d.km', new Intl.NumberFormat(i18n.locale).format(Math.round(t.km ?? 0)) + ' km'],
    ['own.d.exp', String(t.expenses ?? 0)],
    ['own.d.groups', String(s.groups)],
    [
      'own.d.ideas',
      s.ideas.total + (s.ideas.open ? ' · ' + i18n.t('own.new', { n: s.ideas.open }) : ''),
    ],
  ].map(([k, v]) => [i18n.t(k), v]);
}
