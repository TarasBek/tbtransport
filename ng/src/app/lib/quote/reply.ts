/* ✉️ The answer to the dispatcher, ready to copy, in his language. */
import { type Missing, type Van } from './quote';

export type ReplyLang = 'en' | 'de' | 'pl' | 'es';
export const REPLY_LANGS: readonly ReplyLang[] = ['en', 'de', 'pl', 'es'];
interface Words {
  hello: string;
  van: string;
  net: string;
  ask: string;
  price: string;
  sorry: string;
  max: string;
  miss: Record<Missing, string>;
}
const W: Record<ReplyLang, Words> = {
  en: {
    hello: 'Hello, I can take this load:',
    van: 'Van',
    net: 'net',
    ask: 'Please send me:',
    price: 'Price',
    sorry: 'Hello, sorry, this load does not fit in my van',
    max: 'max.',
    miss: {
      day: 'loading date',
      unload: 'unloading date and time',
      kg: 'weight',
      size: 'cargo dimensions',
    },
  },
  de: {
    hello: 'Hallo, diese Ladung kann ich übernehmen:',
    van: 'Fahrzeug',
    net: 'netto',
    ask: 'Bitte schicken Sie mir noch:',
    price: 'Preis',
    sorry: 'Hallo, diese Ladung passt leider nicht in mein Fahrzeug',
    max: 'max.',
    miss: {
      day: 'Ladedatum',
      unload: 'Entladedatum und Uhrzeit',
      kg: 'Gewicht',
      size: 'Maße der Ware',
    },
  },
  pl: {
    hello: 'Dzień dobry, mogę wziąć ten ładunek:',
    van: 'Auto',
    net: 'netto',
    ask: 'Proszę jeszcze o:',
    price: 'Cena',
    sorry: 'Dzień dobry, niestety ten ładunek nie wejdzie do mojego auta',
    max: 'maks.',
    miss: {
      day: 'datę załadunku',
      unload: 'datę i godzinę rozładunku',
      kg: 'wagę',
      size: 'wymiary towaru',
    },
  },
  es: {
    hello: 'Hola, puedo hacer esta carga:',
    van: 'Furgoneta',
    net: 'sin IVA',
    ask: 'Por favor, envíeme:',
    price: 'Precio',
    sorry: 'Hola, lo siento, esta carga no cabe en mi furgoneta',
    max: 'máx.',
    miss: {
      day: 'fecha de carga',
      unload: 'fecha y hora de descarga',
      kg: 'peso',
      size: 'medidas de la mercancía',
    },
  },
};
export interface Answer {
  from: string;
  to: string;
  /** minutes to the loading place; null = unknown */
  lt: number | null;
  tt: number;
  price: number;
  van: string;
  size: Van;
  missing: Missing[];
}
const HOUR = 60;
/** «LT: 3 h»: whole hours, rounded up */
const hours = (min: number): string => Math.max(1, Math.ceil(min / HOUR)) + ' h';
const sizeOf = (v: Van, max: string): string =>
  [v.kg ? v.kg + ' kg' : '', v.l && v.w ? [v.l, v.w, v.h].filter(Boolean).join(' × ') + ' cm' : '']
    .filter(Boolean)
    .map((x, i) => (i ? x : max + ' ' + x))
    .join(', ');

export function yes(a: Answer, lang: ReplyLang): string {
  const w = W[lang],
    size = sizeOf(a.size, w.max);
  return [
    w.hello,
    a.from + ' – ' + a.to,
    '',
    ...(a.lt === null ? [] : ['LT: ' + hours(a.lt)]),
    'TT: ' + hours(a.tt),
    `${w.price}: ${a.price} € ${w.net}`,
    ...(a.van || size ? [`${w.van}: ${[a.van, size].filter(Boolean).join(', ')}`] : []),
    ...(a.missing.length ? ['', w.ask + ' ' + a.missing.map((m) => w.miss[m]).join(', ')] : []),
  ].join('\n');
}
export function no(size: Van, lang: ReplyLang): string {
  const s = sizeOf(size, W[lang].max);
  return W[lang].sorry + (s ? ' (' + s + ').' : '.');
}
