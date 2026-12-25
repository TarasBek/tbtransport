/* Pieces every loads screen uses: route head, price, status tag, trust line, buttons, short/whole card.
   Buttons carry data-m / data-id: market.js handles the clicks for all screens in one place. */
import type { ComponentChildren } from 'preact';
import type { Load } from '../types';

/** what the pieces need from the loads screen around them */
export interface Ctx {
  tr: (s: string) => string;
  LG: boolean;
  eur: (n: number | string) => string;
  day: (d: string) => string;
  hm: (t: string) => string;
  stars: (s: unknown) => string;
  dmy: (s: string | null | undefined) => string;
  open: Set<string>;
  unread: (id: string, d?: string) => number;
  newBids: (l: AnyLoad) => number;
  att: (l: AnyLoad) => number;
  trustArr: (t: unknown) => string[];
  netCalc: (l: AnyLoad, d: number | null) => { net: number } | null;
  myId: () => string | undefined;
  loaded: boolean;
}
/** a load as the screens get it: the typed fields plus what each list adds */
export type AnyLoad = Load & Record<string, any>;

export const PACK: Record<string, string> = { euro: 'Європалети', pallet: 'Інші палети', box: 'Коробки', piece: 'Штуки', other: 'Інше' };
export const BODY: Record<string, string> = { any: 'Будь-яке авто', van: 'Бус', tent: 'Тент', box: 'Фургон', reefer: 'Рефрижератор' };
export const REQ: Record<string, string> = { direct: 'Пряма доставка', lift: 'Гідроборт', exchange: 'Обмін палет', side: 'Завантаження збоку', nostack: 'Не штабелювати', straps: 'Потрібні ремені', adr: 'ADR', customs: 'Митниця' };
export const PAY: Record<string, string> = { 0: 'одразу', 7: '7', 14: '14', 30: '30', 45: '45', 60: '60' };
export const ldm = (i: any): number => (i.qty && i.l && i.w ? Math.round(i.qty * i.l * i.w / 24000 * 10) / 10 : 0); /* loading metres: floor area / 2.4 m */
const when = (c: Ctx, d?: string | null, t?: string | null) => (d ? c.day(d) + (t ? ', ' + t : '') : '');
const join = (parts: ComponentChildren[], sep: ComponentChildren) => parts.flatMap((p, i) => (i ? [sep, p] : [p]));

export const Btn = ({ m, id, cls, children }: { m: string; id?: string; cls?: string; children: ComponentChildren }) => <button type="button" class={'mb ' + (cls || '')} data-m={m} data-id={id}>{children}</button>;
export const Link = ({ c, m, id, red, t }: { c: Ctx; m: string; id?: string; red?: boolean; t: string }) => <button type="button" class={'ml ' + (red ? 'r' : '')} data-m={m} data-id={id}>{c.tr(t)}</button>;

export function Price({ c, l }: { c: Ctx; l: AnyLoad }) {
  const p = l.agreed || l.price;
  return <div class="mk-p">{p ? [c.eur(p), l.km ? <small>{(Number(p) / l.km).toFixed(2)} €/km</small> : null] : c.LG || l.crew ? null : <small>{c.tr('Твоя ціна')}</small>}</div>;
}

/** route with both dates, then what it is, then what the vehicle needs. Exact addresses exist only once a load is agreed */
export function Head({ c, l, tag }: { c: Ctx; l: AnyLoad; tag?: ComponentChildren }) {
  const i = l.info || {}, own = !l.other || c.LG || l.status !== 'open', stops: any[] = Array.isArray(i.stops) ? i.stops : [];
  const at = (k: 'from' | 'to') => (own && l[k + '_addr'] && l[k + '_addr'] !== l[k + '_label'] ? [<br />, l[k + '_addr'] + (i[k[0] + 'm'] ? ' · ✍️ ' + c.tr('вписано вручну') : '')] : null);
  const cargo = [i.cargo, i.qty && i.qty + ' × ' + c.tr(PACK[i.pack] || PACK.other), i.l && i.w && [i.l, i.w, i.h].filter(Boolean).join('×') + ' cm', l.weight && l.weight + ' kg', ldm(i) && ldm(i) + ' LDM'].filter(Boolean).join(' · ');
  const ch = [i.body && i.body !== 'any' && BODY[i.body] && '🚐 ' + c.tr(BODY[i.body]), i.temp && '❄️ ' + i.temp].concat((Array.isArray(i.req) ? i.req : []).map((r: string) => REQ[r] && c.tr(REQ[r]))).filter(Boolean);
  return <>
    <div class="mk-top"><div>{tag}</div><Price c={c} l={l} /></div>
    <div class="mk-rt">
      <i>⬆️</i><b>{l.from_label}</b><small>{when(c, l.load_date, l.load_time)}{at('from')}</small>
      {stops.map((x, j) => [<i>{x.t === 'u' ? '⤵️' : '⤴️'}</i>, <b>{x.label}</b>, <small>{c.tr(x.t === 'u' ? 'Вивантаження' : 'Завантаження')}{x.date ? ' · ' + when(c, x.date, x.time) : ''}{own && l.stops_addr && l.stops_addr[j] && l.stops_addr[j] !== x.label ? [<br />, l.stops_addr[j]] : null}</small>])}
      <i>⬇️</i><b>{l.to_label}</b><small>{when(c, l.unload_date, l.unload_time) || c.tr('Час вивантаження не вказано')}{at('to')}</small>
    </div>
    <div class="mk-s" style="margin-top:2px">{l.km ? ['🛣 ' + (i.fm || i.tm ? '~' : '') + l.km + ' km', <br />] : null}{cargo ? '📦 ' + cargo : null}{i.pay != null && PAY[i.pay] ? [<br />, '💶 ' + c.tr('Оплата') + ': ' + (+i.pay ? PAY[i.pay] + ' ' + c.tr('днів') : c.tr(PAY[0]))] : null}</div>
    {ch.length ? <div class="mk-ch">{ch.map((x) => <span>{x}</span>)}</div> : null}
    {l.priv ? <div class="mk-n">🔒 {l.priv}</div> : null}
  </>;
}

const TAGS = (LG: boolean): Record<string, [string, string]> => ({ open: ['Чекає на водія', 'b'], taken: [LG ? 'Водія знайдено' : 'Взято', 'g'], onway: ['Їде на завантаження', 'g'], loaded: ['Завантажено, в дорозі', 'g'], delivered: ['Доставлено', ''], declined: ['Водій відмовився', 'r'], cancelled: ['Скасовано', 'r'] });
export const Tag = ({ c, l }: { c: Ctx; l: AnyLoad }) => { const t = TAGS(c.LG)[l.status]; return <span class={'mk-tag ' + t[1]}>{c.tr(t[0])}</span>; };
export const Note = ({ l }: { l: AnyLoad }) => (l.note ? <div class="mk-n">{l.note}</div> : null);
export const Trust = ({ c, t }: { c: Ctx; t: unknown }) => { const a = c.trustArr(t); return a.length ? <div class="mk-tr">{a.join(' · ')}</div> : null; };
export const Badge = ({ n }: { n: number }) => (n ? <> <span class="mk-badge">{n}</span></> : null);
export const ChatBtn = ({ c, l, d }: { c: Ctx; l: AnyLoad; d?: string }) => (d ? <button type="button" data-m="chat" data-id={l.id} data-d={d}>💬 {c.tr('Чат')}<Badge n={c.unread(l.id, d)} /></button> : null);

/** what is left after diesel and tolls (driver's own consumption and the real route) */
export function Net({ c, l, d }: { c: Ctx; l: AnyLoad; d: number | null }) {
  const x = c.netCalc(l, d); if (!x) return null;
  return <div class="mk-tr" style="color:#178a4c">≈ {c.eur(x.net)} {c.tr('чистими')} · {(x.net / l.km!).toFixed(2)} €/km <button type="button" class="ml" style="padding:0 4px;font-size:13px" data-m="netinfo" data-id={l.id} aria-label={c.tr('Як пораховано')}>ⓘ</button></div>;
}

const ARR: Record<string, [string, string]> = { to: ['Водій на місці розвантаження', 'Ти на місці розвантаження'], from: ['Водій на місці завантаження', 'Ти на місці завантаження'] };
export function Arrived({ c, l }: { c: Ctx; l: AnyLoad }) {
  const a = l.status === 'loaded' && l.at_to ? ['to', l.at_to] : ['taken', 'onway'].includes(l.status) && l.at_from ? ['from', l.at_from] : null; if (!a) return null;
  return <div class="mk-tr" style="color:#1f7a3f">🟢 {c.LG ? c.tr(ARR[a[0]][0]) + ' ' + c.tr('з') + ' ' + c.hm(a[1]) : c.tr(ARR[a[0]][1]) + (l.status === 'loaded' ? ' · ' + c.tr('натисни «Доставив», коли вивантажиш') : l.status === 'onway' ? ' · ' + c.tr('натисни «Завантажився», коли завантажать') : '')}</div>;
}

/** the short card: route, dates, price; what needs attention is marked */
export function Summary({ c, l, tag, children }: { c: Ctx; l: AnyLoad; tag?: ComponentChildren; children?: ComponentChildren }) {
  const i = l.info || {}, n = (Array.isArray(i.stops) ? i.stops : []).length, u = c.unread(l.id), nb = c.newBids(l);
  return <>
    <div class="mk-top"><div>{tag}</div><Price c={c} l={l} /></div>
    <div class="mk-r">{l.from_label} <i>→</i> {l.to_label}{n ? <> <span class="mk-plus">+{n}</span></> : null}{u ? <> <span class="mk-plus" style="background:#fdecec;color:#c93c3c">💬 {u} {c.tr('нові')}</span></> : null}{nb ? <> <span class="mk-plus" style="background:#fdecec;color:#c93c3c">🙋 {nb} {c.tr('нові')}</span></> : null}</div>
    <div class="mk-s" style="margin-top:4px">📅 {when(c, l.load_date, l.load_time)}{l.unload_date && l.unload_date !== l.load_date ? ' → ' + c.day(l.unload_date) : ''}{l.km ? ' · ' + l.km + ' km' : ''}{l.weight ? ' · ' + l.weight + ' kg' : ''}</div>
    <Arrived c={c} l={l} />
    {children}
  </>;
}
const More = ({ c, l }: { c: Ctx; l: AnyLoad }) => <button type="button" class="ml mk-more" data-m="exp" data-id={l.id}>{c.open.has(l.id) ? c.tr('Згорнути') + ' ▴' : c.tr('Детальніше') + ' ▾'}</button>;
/** «Детальніше» opens the whole card; the short one otherwise */
export function Card({ c, l, cls, full, short }: { c: Ctx; l: AnyLoad; cls?: string; full: () => ComponentChildren; short: () => ComponentChildren }) {
  const A = c.att(l) ? ' mk-att' : '';
  return c.open.has(l.id)
    ? <div data-card={l.id} class={'mk-c' + (cls ? ' ' + cls : '') + A}>{full()}<More c={c} l={l} /></div>
    : <div data-card={l.id} class={'mk-c mk-short' + A + (cls ? ' ' + cls : '')}>{short()}<More c={c} l={l} /></div>;
}
export const Empty = ({ c, t }: { c: Ctx; t: string }) => <div class="mk-c mk-e">{c.loaded ? c.tr(t) : '⏳'}</div>;
export { join };
