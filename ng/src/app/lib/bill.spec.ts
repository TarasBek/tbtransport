import {
  billNet,
  billProblem,
  blankBuyer,
  buyerLines,
  clientNames,
  counterBefore,
  counterOf,
  dueText,
  eurDe,
  findBuyer,
  makeBill,
  payTag,
  serviceText,
  suggestNo,
  withBuyer,
  type BillDraft,
  type BillSeller,
} from './bill';
import { partyOf } from './firm';

const seller: BillSeller = {
  party: partyOf({
    name: 'Taras Bek',
    vat: 'ATU1',
    firm: { addr: 'Gasse 1', zip: '1100', city: 'Wien', country: 'AT' },
  }),
  bank: { iban: 'AT1' },
};
const buyer = {
  ...blankBuyer('Gamma'),
  company: 'GAMMA SP. Z O.O.',
  addr: 'Witosa 24',
  zip: '67-200',
  city: 'Głogów',
  country: 'PL',
  vat: 'PL1',
};
const trip = (id: string, date: string, price: number, to = 'München, DE') => ({
  id,
  date,
  from: 'Linz, AT',
  to,
  via: [],
  price,
});
const draft: BillDraft = { no: 'RE-2026-003', date: '2026-12-28', buyer, trips: ['b', 'a'] };

test('several trips on one invoice: by date, reverse charge for a client in another EU country', () => {
  const all = [
      trip('a', '2026-12-20', 0.1),
      trip('b', '2026-12-15', 0.2),
      trip('c', '2026-12-01', 9),
    ],
    d = makeBill(draft, all, seller);
  expect([d.net, d.vat, d.total, d.due]).toEqual([0.3, 0, 0.3, '2027-01-04']);
  expect(d.lines[0].text).toBe('Internationale Güterbeförderung\n15.12.2026 · Linz – München');
  expect(serviceText(d)).toEqual(['Leistungszeitraum', '15.12.2026 – 20.12.2026']);
  expect(d.note).toMatch(/Reverse Charge/);
  expect(buyerLines(d.buyer)[3]).toBe('POLEN');
});

test('an Austrian client: 20 % VAT, a trip inside the country is not called international', () => {
  const d = makeBill(
    { ...draft, trips: ['a'], buyer: { ...buyer, country: 'AT', vat: 'ATU2' } },
    [trip('a', '2026-12-20', 100, 'Wien, AT')],
    seller,
  );
  expect([d.vat, d.total]).toEqual([20, 120]);
  expect(d.lines[0].text).toMatch(/^Güterbeförderung/);
  expect(serviceText(d)).toEqual(['Leistungsdatum', '20.12.2026']);
});

test('the number goes on from the typed one and keeps its prefix', () => {
  expect(suggestNo(null, '2026-12-30')).toBe('RE-2026-001');
  expect(suggestNo(counterOf('AB-2026-014'), '2026-12-30')).toBe('AB-2026-015');
  expect(suggestNo(counterOf('AB-2026-014'), '2027-01-02')).toBe('AB-2027-001');
  expect(counterOf('special')).toBeNull();
});

test('clients are found by their journal name and kept once', () => {
  expect(findBuyer([buyer], 'gamma ')?.vat).toBe('PL1');
  expect(findBuyer([buyer], '')).toBeUndefined();
  expect(withBuyer([buyer], { ...buyer, city: 'X' }).map((b) => b.city)).toEqual(['X']);
});

test('what is missing', () => {
  expect(billProblem(draft)).toBeNull();
  expect(billProblem({ ...draft, trips: [] })).toBe('bill.err.trips');
  expect(billProblem({ ...draft, no: ' ' })).toBe('bill.err.no');
  expect(billProblem({ ...draft, buyer: blankBuyer('X') })).toBe('bill.err.buyer');
  expect(billProblem({ ...draft, buyer: { ...buyer, country: 'Polen' } })).toBe('firm.err.country');
  expect(eurDe(4797.5)).toBe('4.797,50 €');
});

test('quick payment: 5 % off the whole invoice, shown on it; no discount leaves no trace', () => {
  const d = makeBill(
    { ...draft, trips: ['a'], buyer: { ...buyer, off: 5 } },
    [trip('a', '2026-12-20', 5050)],
    seller,
  );
  expect(d.cut).toEqual({ pct: 5, gross: 5050, sum: 252.5 });
  expect([d.lines[0].net, d.net, d.total]).toEqual([5050, 4797.5, 4797.5]);
  expect(makeBill(draft, [trip('a', '2026-12-20', 1)], seller).cut).toBeUndefined();
  expect(billNet([0.33], 5)).toEqual({ gross: 0.33, cut: 0.02, net: 0.31 });
});

test('the days to pay: a date, or counted from the documents', () => {
  const due = (b: object) =>
    dueText(
      makeBill({ ...draft, buyer: { ...buyer, ...b } }, [trip('a', '2026-12-20', 1)], seller),
    );
  expect(due({})).toEqual(['Fälligkeitsdatum', '04.01.2027']);
  expect(due({ fromDocs: true })).toEqual(['Zahlungsziel', '7 Tage nach Erhalt der Dokumente']);
});

test('the money is due N days after the client got the documents', () => {
  const doc = makeBill(draft, [trip('a', '2026-12-20', 1)], seller),
    bill = { ...draft, doc, buyer: { ...buyer, fromDocs: true } };
  expect(payTag(bill, '2027-02-01')).toMatchObject({ day: null, late: false, fromDocs: true });
  const got = { ...bill, got: '2026-12-29' };
  expect(payTag(got, '2027-01-05')).toMatchObject({ day: '2027-01-05', late: false });
  expect(payTag(got, '2027-01-06').late).toBe(true);
  const parcel = { no: 'R', num: '1', st: 'InTransit', delivered: '' };
  expect(payTag(bill, '2027-01-01', parcel)).toMatchObject({ day: null, onWay: true });
  const there = { ...parcel, st: 'Delivered', delivered: '2026-12-31' };
  expect(payTag(bill, '2027-01-01', there)).toMatchObject({ day: '2027-01-07', onWay: false });
  expect(payTag(got, '2027-01-01', there).day).toBe('2027-01-05');
  expect(payTag({ ...draft, doc }, '2026-12-30')).toMatchObject({
    day: '2027-01-04',
    fromDocs: false,
  });
});

test('my logists and the kept clients are one list, nobody twice', () => {
  expect(clientNames(['gamma', 'Alfa'], [buyer])).toEqual(['gamma', 'Alfa']);
  expect(clientNames([buyer.company], [buyer])).toEqual([buyer.company]);
  expect(clientNames([], [buyer])).toEqual(['Gamma']);
  expect(withBuyer([buyer], { ...buyer, company: 'New name' }).length).toBe(1);
});

test('deleting the last invoice gives its number back; an older one leaves the counter', () => {
  const now = { y: '2026', n: 5 };
  expect(suggestNo(counterBefore('RE-2026-005', now), '2026-12-30')).toBe('RE-2026-005');
  expect(counterBefore('RE-2026-004', now)).toBeNull();
  expect(counterBefore('special', now)).toBeNull();
  expect(counterBefore('RE-2026-005', undefined)).toBeNull();
});
