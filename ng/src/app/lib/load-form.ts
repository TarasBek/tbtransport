/* ＋ A new load: the form's values, their checks and what goes to the database (tb_load_post) – the same rules
   and fields as the old app (shim/market.js post). */
import { type LoadPlace } from './load-place';
import { type Load } from './loads.model';
import { parseNum } from './money';

export interface FormStop {
  t: 'l' | 'u';
  place: LoadPlace | null;
  date: string;
  time: string;
}
export interface LoadForm {
  from: LoadPlace | null;
  to: LoadPlace | null;
  stops: FormStop[];
  ld: string;
  l1: string;
  l2: string;
  ud: string;
  u1: string;
  u2: string;
  cargo: string;
  weight: string;
  qty: string;
  pack: string;
  l: string;
  w: string;
  h: string;
  body: string;
  temp: string;
  req: string[];
  price: string;
  pay: number;
  /** first only for own drivers: minutes (0 = everybody at once) */
  who: number;
  note: string;
  priv: string;
}
/** «show first to my drivers» choices, minutes (0 = everybody at once) */
export const WHO_FIRST = [0, 30, 120] as const;
const EURO_L = '120',
  EURO_W = '80',
  DEFAULT_PAY = 30;
export const emptyForm = (): LoadForm => ({
  from: null,
  to: null,
  stops: [],
  ld: '',
  l1: '',
  l2: '',
  ud: '',
  u1: '',
  u2: '',
  cargo: '',
  weight: '',
  qty: '',
  pack: 'euro',
  l: EURO_L,
  w: EURO_W,
  h: '',
  body: 'any',
  temp: '',
  req: [],
  price: '',
  pay: DEFAULT_PAY,
  who: 0,
  note: '',
  priv: '',
});

/** «Copy» / «Post again»: places, cargo and price of an old load; dates are new */
export function formOfLoad(l: Load): LoadForm {
  const i = l.info ?? {},
    at = (k: 'from' | 'to'): LoadPlace => ({
      label: k === 'from' ? l.from_label : l.to_label,
      addr: (k === 'from' ? l.from_addr : l.to_addr) || (k === 'from' ? l.from_label : l.to_label),
      p: k === 'from' ? [l.from_lat, l.from_lng] : [l.to_lat, l.to_lng],
      manual: !!(k === 'from' ? i.fm : i.tm),
    });
  return {
    ...emptyForm(),
    from: at('from'),
    to: at('to'),
    stops: (i.stops ?? []).map((x, j) => ({
      t: x.t,
      place: { label: x.label, addr: l.stops_addr?.[j] || x.label, p: [x.lat ?? 0, x.lng ?? 0] },
      date: '',
      time: '',
    })),
    cargo: i.cargo ?? '',
    weight: l.weight ? String(l.weight) : '',
    qty: i.qty ? String(i.qty) : '',
    pack: i.pack ?? 'euro',
    l: i.l ? String(i.l) : '',
    w: i.w ? String(i.w) : '',
    h: i.h ? String(i.h) : '',
    body: i.body ?? 'any',
    temp: i.temp ?? '',
    req: i.req ?? [],
    price: l.price ? String(Number(l.price)) : '',
    pay: i.pay ?? DEFAULT_PAY,
    note: l.note ?? '',
    priv: l.priv ?? '',
  };
}

/** the first problem: [translation key, field] or null */
export function formProblem(v: LoadForm, today: string): [string, string] | null {
  if (!v.from) return ['form.err.place', 'from'];
  if (!v.ld || v.ld < today) return ['form.err.ld', 'ld'];
  if (!v.l1) return ['form.err.l1', 'l1'];
  if (v.l2 && v.l2 < v.l1) return ['form.err.span', 'l2'];
  if (!v.to) return ['form.err.place', 'to'];
  if (!v.ud || v.ud < v.ld) return ['form.err.ud', 'ud'];
  if (!v.u1) return ['form.err.u1', 'u1'];
  if (v.u2 && v.u2 < v.u1) return ['form.err.span', 'u2'];
  if (v.ud === v.ld && (v.u2 || v.u1) <= v.l1) return ['form.err.order', 'u1'];
  if (!v.cargo.trim()) return ['form.err.cargo', 'cargo'];
  if (!parseNum(v.weight)) return ['form.err.weight', 'weight'];
  if (v.price.trim() && !parseNum(v.price)) return ['form.err.price', 'price'];
  for (const k of ['qty', 'l', 'w', 'h'] as const)
    if (v[k].trim() && !parseNum(v[k])) return ['form.err.num', k];
  const j = v.stops.findIndex((s) => !s.place);
  return j >= 0 ? ['form.err.place', 's' + j] : null;
}

const span = (a: string, b: string): string => a + (b && b !== a ? '–' + b : '');

/** the cargo, vehicle and stops part of a new load */
function infoOf(v: LoadForm, stops: (FormStop & { place: LoadPlace })[]): Record<string, unknown> {
  const qty = parseNum(v.qty),
    info: Record<string, unknown> = {
      cargo: v.cargo.trim(),
      pack: v.pack,
      body: v.body,
      pay: v.pay,
      req: v.req,
    };
  if (v.from?.manual) info['fm'] = 1;
  if (v.to?.manual) info['tm'] = 1;
  if (stops.length)
    info['stops'] = stops.map((s) => ({
      t: s.t,
      label: s.place.label,
      lat: s.place.p[0],
      lng: s.place.p[1],
      date: s.date || null,
      time: s.time || null,
    }));
  if (qty) {
    info['qty'] = Math.round(qty);
    for (const k of ['l', 'w', 'h'] as const) {
      const n = parseNum(v[k]);
      if (n) info[k] = Math.round(n);
    }
  }
  if (v.body === 'reefer' && v.temp.trim()) info['temp'] = v.temp.trim();
  return info;
}

/** what tb_load_post gets */
export function postOf(
  v: LoadForm,
  km: number | null,
  target: string | null,
): Record<string, unknown> {
  const from = v.from as LoadPlace,
    to = v.to as LoadPlace,
    stops = v.stops.filter((s) => s.place) as (FormStop & { place: LoadPlace })[];
  return {
    target,
    from: from.label,
    from_addr: from.addr,
    from_lat: from.p[0],
    from_lng: from.p[1],
    to: to.label,
    to_addr: to.addr,
    to_lat: to.p[0],
    to_lng: to.p[1],
    km,
    date: v.ld,
    time: span(v.l1, v.l2),
    unload_date: v.ud,
    unload_time: span(v.u1, v.u2),
    info: infoOf(v, stops),
    priv: v.priv.trim(),
    weight: Math.max(1, Math.round(parseNum(v.weight) ?? 1)),
    note: v.note.trim(),
    price: parseNum(v.price),
    stops_addr: stops.length ? stops.map((s) => s.place.addr || s.place.label) : null,
    partners: target ? 0 : v.who,
  };
}

/** a saved template, in the old app's shape (docs «_mk/tpl»): places, stops as s0, s1 …, cargo in info */
export interface OldTemplate {
  name: string;
  f: Record<string, unknown> & {
    from?: LoadPlace & { p: [number, number] };
    to?: LoadPlace & { p: [number, number] };
    stops?: { t: 'l' | 'u' }[];
    info?: Record<string, unknown>;
  };
}
const str = (x: unknown): string => (x === undefined || x === null ? '' : String(x));

export function formOfTemplate(t: OldTemplate): LoadForm {
  const f = t.f,
    i = f.info ?? {};
  return {
    ...emptyForm(),
    from: f.from ?? null,
    to: f.to ?? null,
    stops: (f.stops ?? []).map((s, j) => ({
      t: s.t,
      place: (f['s' + j] as LoadPlace | undefined) ?? null,
      date: '',
      time: '',
    })),
    cargo: str(i['cargo']),
    pack: str(i['pack']) || 'euro',
    body: str(i['body']) || 'any',
    pay: Number(i['pay'] ?? DEFAULT_PAY),
    temp: str(i['temp']),
    qty: str(i['qty']),
    l: str(i['l']),
    w: str(i['w']),
    h: str(i['h']),
    req: Array.isArray(i['req']) ? (i['req'] as string[]) : [],
    weight: str(f['weight']),
    note: str(f['note']),
    priv: str(f['priv']),
    price: str(f['price']),
    who: Number(f['who']) || 0,
  };
}

export function templateOfForm(name: string, v: LoadForm): OldTemplate {
  const f: OldTemplate['f'] = {
    stops: [],
    info: {
      cargo: v.cargo,
      pack: v.pack,
      body: v.body,
      pay: v.pay,
      temp: v.temp,
      qty: v.qty,
      l: v.l,
      w: v.w,
      h: v.h,
      req: v.req,
    },
    weight: v.weight,
    note: v.note,
    priv: v.priv,
    price: v.price,
    who: String(v.who),
  };
  if (v.from) f.from = v.from;
  if (v.to) f.to = v.to;
  v.stops.forEach((s) => {
    if (!s.place) return;
    f['s' + (f.stops ?? []).length] = s.place;
    f.stops?.push({ t: s.t });
  });
  return { name: name.slice(0, 60), f };
}
