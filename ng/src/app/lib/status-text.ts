/* 📋 The status as a short text for WhatsApp / Timocom, in the language of the logists (not the app's). */
import { effective, type StatusState } from './status';

const L = {
  de: {
    loc: 'de-AT',
    free: 'Frei – suche Ladung',
    now: 'ab sofort',
    busy: 'Unterwegs',
    freeAt: 'Frei ab',
    in: 'in',
    off: 'Nicht verfügbar – wieder ab',
    z: 'Zuladung möglich',
    pay: 'Nutzlast',
    pal: 'EUR-Pal.',
    link: 'Status & Planung',
    wa: 'WhatsApp',
  },
  pl: {
    loc: 'pl-PL',
    free: 'Wolny – szukam ładunku',
    now: 'od zaraz',
    busy: 'W trasie',
    freeAt: 'Wolny od',
    in: 'w',
    off: 'Niedostępny – ponownie od',
    z: 'Możliwy doładunek',
    pay: 'Ładowność',
    pal: 'pal. EUR',
    link: 'Status i plan',
    wa: 'WhatsApp',
  },
  en: {
    loc: 'en-GB',
    free: 'Available – looking for a load',
    now: 'available now',
    busy: 'On the road',
    freeAt: 'Available from',
    in: 'in',
    off: 'Not available – back from',
    z: 'Extra load possible',
    pay: 'Payload',
    pal: 'EUR pallets',
    link: 'Status & schedule',
    wa: 'WhatsApp',
  },
};
export type TextLang = keyof typeof L;

export function statusText(s: StatusState, lang: TextLang, link: string, td: string): string {
  const t = L[lang];
  const day = (d?: string, time?: string): string =>
    d
      ? new Intl.DateTimeFormat(t.loc, {
          weekday: 'short',
          day: '2-digit',
          month: '2-digit',
        }).format(new Date(d + 'T12:00:00')) + (time ? ' ' + time : '')
      : '?';
  const e = effective(s, td),
    out: string[] = [];
  if (e.status === 'free')
    out.push('🟢 ' + t.free, '📍 ' + (e.currentLocation || '?') + ' – ' + t.now);
  else if (e.status === 'off') out.push('⛔ ' + t.off + ' ' + day(e.backFrom));
  else {
    const tr = e.trip;
    out.push(
      '🔴 ' +
        t.busy +
        (tr ? ' ' + tr.from + ' → ' + tr.to : e.currentLocation ? ' – ' + e.currentLocation : ''),
    );
    out.push(
      '🟢 ' + t.freeAt + ' ' + day(e.freeFrom, e.freeTime) + ' ' + t.in + ' ' + (e.freeCity || '?'),
    );
    if (e.addl === 'yes') out.push('➕ ' + t.z + (e.cap ? ' (' + e.cap + ')' : ''));
  }
  const v = s.vehicle,
    vl = [v.model || 'Transporter'];
  if (v.payload) vl.push(t.pay + ' ' + v.payload + ' kg');
  if (v.length && v.width && v.height) vl.push(v.length + '×' + v.width + '×' + v.height + ' cm');
  if (v.pallets) vl.push(v.pallets + ' ' + t.pal);
  out.push('🚐 ' + vl.join(' · '));
  if (s.note) out.push('ℹ️ ' + s.note);
  if (s.phone) out.push('📞 ' + s.phone + ' (' + t.wa + ')');
  out.push('🔗 ' + t.link + ': ' + link);
  return out.join('\n');
}
