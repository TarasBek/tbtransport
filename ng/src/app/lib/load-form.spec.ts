import {
  emptyForm,
  formOfLoad,
  formOfTemplate,
  formProblem,
  postOf,
  templateOfForm,
  type LoadForm,
} from './load-form';

const W = {
  label: 'AT-1100 Wien',
  addr: 'Hauptstr. 1, 1100 Wien, AT',
  p: [48.2, 16.4] as [number, number],
};
const G = {
  label: 'AT-8010 Graz',
  addr: 'Graz, AT',
  p: [47.07, 15.44] as [number, number],
  manual: true,
};
const ok = (): LoadForm => ({
  ...emptyForm(),
  from: W,
  to: G,
  ld: '2026-12-28',
  l1: '08:00',
  ud: '2026-12-28',
  u1: '14:00',
  u2: '16:00',
  cargo: 'Papier',
  weight: '800',
  qty: '4',
});

test('checks: one problem at a time, with its field', () => {
  expect(formProblem(ok(), '2026-12-25')).toBeNull();
  expect(formProblem({ ...ok(), ld: '2026-12-20' }, '2026-12-25')).toEqual(['form.err.ld', 'ld']);
  expect(formProblem({ ...ok(), u1: '07:00', u2: '' }, '2026-12-25')).toEqual([
    'form.err.order',
    'u1',
  ]);
  expect(formProblem({ ...ok(), weight: 'x' }, '2026-12-25')).toEqual([
    'form.err.weight',
    'weight',
  ]);
  expect(
    formProblem({ ...ok(), stops: [{ t: 'u', place: null, date: '', time: '' }] }, '2026-12-25'),
  ).toEqual(['form.err.place', 's0']);
});

test('what goes to the database', () => {
  const p = postOf({ ...ok(), price: '450,5' }, 200, null);
  expect(p).toMatchObject({
    from: 'AT-1100 Wien',
    to_lat: 47.07,
    km: 200,
    time: '08:00',
    unload_time: '14:00–16:00',
    weight: 800,
    price: 450.5,
    partners: 0,
  });
  expect(p['info']).toEqual({
    cargo: 'Papier',
    pack: 'euro',
    body: 'any',
    pay: 30,
    req: [],
    tm: 1,
    qty: 4,
    l: 120,
    w: 80,
  });
});

test('a copy keeps places and cargo, not the dates', () => {
  const f = formOfLoad({
    id: 'a',
    status: 'delivered',
    from_label: 'Wien',
    to_label: 'Graz',
    from_lat: 1,
    from_lng: 2,
    to_lat: 3,
    to_lng: 4,
    load_date: '2026-01-01',
    created_at: '',
    price: 300,
    info: { cargo: 'Holz', tm: true },
  });
  expect([f.from?.label, f.to?.manual, f.cargo, f.price, f.ld]).toEqual([
    'Wien',
    true,
    'Holz',
    '300',
    '',
  ]);
});

test('templates keep the old app shape both ways', () => {
  const v = { ...ok(), stops: [{ t: 'u' as const, place: G, date: '', time: '' }] };
  const t = templateOfForm('Wien → Graz', v);
  expect(Object.keys(t.f)).toContain('s0');
  const back = formOfTemplate(t);
  expect([back.from?.label, back.stops[0].place?.label, back.cargo, back.weight]).toEqual([
    'AT-1100 Wien',
    'AT-8010 Graz',
    'Papier',
    '800',
  ]);
});
