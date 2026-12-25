import { cargoLines, invoiceDocOf, orderDocOf } from './load-docs';
import { partyOf } from './firm';
import { type Load } from './loads.model';

const l: Load = {
  id: 'abcd-1',
  status: 'delivered',
  from_label: 'Wien',
  to_label: 'Graz',
  from_lat: 0,
  from_lng: 0,
  to_lat: 0,
  to_lng: 0,
  load_date: '2026-12-28',
  unload_date: '2026-12-29',
  created_at: '2026-12-20T10:00:00Z',
  km: 200,
  price: 300,
  weight: 800,
  info: {
    cargo: 'Papier',
    qty: 4,
    pack: 'euro',
    l: 120,
    w: 80,
    body: 'van',
    req: ['lift'],
    stops: [{ t: 'u', label: 'Linz' }],
  },
};
const me = partyOf({ company: 'Bek', vat: 'ATU1' }),
  them = partyOf({ company: 'XY', vat: 'DE1' });

test('cargo in English', () => {
  expect(cargoLines(l)).toEqual([
    'Papier · 4 × Euro pallets · 120×80 cm',
    '800 kg · 1.6 LDM',
    'Van, Tail lift',
  ]);
});

test('the order: who is who, 30 days when nothing was said', () => {
  const o = orderDocOf(l, me, them, false);
  expect([o.no, o.driver.company, o.logist.company, o.pay, o.stops?.[0].addr]).toEqual([
    'TB-261220-ABCD',
    'Bek',
    'XY',
    30,
    'Linz',
  ]);
});

test('the invoice line names the route, dates, km and order', () => {
  const d = invoiceDocOf(
    l,
    { no: '2026-001', date: '2026-12-30', due: '2027-01-29', net: 300, vat: 0, total: 300 },
    me,
    them,
    { iban: 'AT1' },
    'Reverse charge',
    'Bek',
  );
  expect(d.lines[0].text).toBe(
    'Transport Wien → Linz → Graz (28.12.2026 – 29.12.2026), ~200 km\nAuftrag / Order TB-261220-ABCD',
  );
  expect([d.rate, d.note, d.service]).toEqual([0, 'Reverse charge', '2026-12-29']);
});
