/* 📄 The documents of a load as data: the transport order and the driver's invoice. English / German, the
   same as the old app (shim/market.js orderPdf, invDoc). */
import {
  type EcmrDoc,
  type InvoiceDoc,
  type OrderDoc,
  type Party,
  type Signature,
} from './docs.model';
import { distanceKm } from './km';
import { dmy } from './pdf';
import { ldm, orderNo } from './loads';
import { type Load } from './loads.model';

const PACK_EN: Record<string, string> = {
  euro: 'Euro pallets',
  pallet: 'pallets',
  box: 'boxes',
  piece: 'pieces',
  other: 'units',
};
const BODY_EN: Record<string, string> = {
  van: 'Van',
  tent: 'Curtainsider',
  box: 'Box van',
  reefer: 'Reefer',
};
const REQ_EN: Record<string, string> = {
  direct: 'Direct delivery',
  lift: 'Tail lift',
  exchange: 'Pallet exchange',
  side: 'Side loading',
  nostack: 'Do not stack',
  straps: 'Straps required',
  adr: 'ADR',
  customs: 'Customs',
};
const DEFAULT_PAY_DAYS = 30;

/** what is carried, in English: goods and packing, weight and loading metres, vehicle needs */
export function cargoLines(l: Load): string[] {
  const i = l.info ?? {};
  return [
    [
      i.cargo,
      i.qty && i.qty + ' × ' + (PACK_EN[i.pack ?? ''] ?? PACK_EN['other']),
      i.l && i.w && [i.l, i.w, i.h].filter(Boolean).join('×') + ' cm',
    ]
      .filter(Boolean)
      .join(' · '),
    [l.weight && l.weight + ' kg', ldm(i) && ldm(i) + ' LDM'].filter(Boolean).join(' · '),
    [i.body && i.body !== 'any' && BODY_EN[i.body], i.temp]
      .concat((i.req ?? []).map((r) => REQ_EN[r]))
      .filter(Boolean)
      .join(', '),
  ].filter(Boolean);
}

/** the transport order; mine is the side looking at it */
export function orderDocOf(l: Load, mine: Party, other: Party, logist: boolean): OrderDoc {
  return {
    no: orderNo(l),
    date: String(l.created_at).slice(0, 10),
    logist: logist ? mine : other,
    driver: logist ? other : mine,
    from: {
      label: l.from_label,
      addr: l.from_addr || l.from_label,
      date: l.load_date,
      time: l.load_time,
    },
    to: {
      label: l.to_label,
      addr: l.to_addr || l.to_label,
      date: l.unload_date,
      time: l.unload_time,
    },
    cargo: cargoLines(l),
    km: l.km,
    price: Number(l.agreed || l.price) || 0,
    pay: l.info?.pay ?? DEFAULT_PAY_DAYS,
    note: l.note,
    priv: l.priv,
    ok: { logist: l.created_at, driver: l.order_ok_at ?? null },
    stops: (l.info?.stops ?? []).map((x, j) => ({
      type: x.t,
      label: x.label,
      addr: l.stops_addr?.[j] || x.label,
      date: x.date,
      time: x.time,
    })),
  };
}

export interface InvoiceHead {
  no: string;
  date: string;
  due: string;
  net: number;
  vat: number;
  total: number;
}

/** the driver's invoice for a delivered load */
export function invoiceDocOf(
  l: Load & { delivered_at?: string | null },
  inv: InvoiceHead,
  seller: Party,
  buyer: Party,
  bank: { iban?: string; bic?: string },
  note: string,
  bankName: string,
): InvoiceDoc {
  const r = inv.net ? Math.round((inv.vat / inv.net) * 1000) / 10 : 0,
    route = [l.from_label, ...(l.info?.stops ?? []).map((x) => x.label), l.to_label].join(' → '),
    dates =
      dmy(l.load_date) +
      (l.unload_date && l.unload_date !== l.load_date ? ' – ' + dmy(l.unload_date) : '');
  return {
    no: inv.no,
    date: inv.date,
    due: inv.due,
    service: String(l.delivered_at || l.unload_date || inv.date).slice(0, 10),
    seller,
    buyer,
    lines: [
      {
        text:
          'Transport ' +
          route +
          ' (' +
          dates +
          ')' +
          (l.km ? ', ~' + l.km + ' km' : '') +
          '\nAuftrag / Order ' +
          orderNo(l),
        net: inv.net,
      },
    ],
    rate: r,
    note: r ? '' : note,
    net: inv.net,
    vat: inv.vat,
    total: inv.total,
    ref: 'Auftrag ' + orderNo(l),
    bank: { iban: bank.iban, bic: bank.bic, name: bankName },
  };
}

/** the e-CMR: parties, goods, and the signatures with how far from the place they were made */
export function ecmrDocOf(
  l: Load,
  mine: Party,
  other: Party,
  logist: boolean,
  vehicle: string,
  sigs: Partial<Record<'sender' | 'receiver', Signature>>,
): EcmrDoc {
  const at = (role: 'sender' | 'receiver'): Signature | undefined => {
    const q = sigs[role];
    if (!q?.signed) return undefined;
    const place: [number, number] =
      role === 'sender' ? [l.from_lat, l.from_lng] : [l.to_lat, l.to_lng];
    return { ...q, dist: q.geo ? Math.round(distanceKm([q.geo.lat, q.geo.lng], place)) : null };
  };
  return {
    no: orderNo(l),
    date: l.load_date,
    logist: logist ? mine : other,
    driver: logist ? other : mine,
    vehicle,
    drv: l.crew_of?.name ?? '',
    from: { label: l.from_label, addr: l.from_addr || l.from_label, date: l.load_date },
    to: { label: l.to_label, addr: l.to_addr || l.to_label, date: l.unload_date },
    cargo: cargoLines(l),
    note: l.note,
    sigs: { sender: at('sender'), receiver: at('receiver') },
  };
}
