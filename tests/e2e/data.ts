/* Test data: one driver, one dispatcher and loads in every state. Each test gets its own fresh copy (make()). */
import { UID, type Json } from './harness.ts';

export function make(role: 'driver' | 'logist' = 'driver') {
  const LG = role === 'logist';
  const firm = { addr: 'Laaer-Berg-Straße 47/147', zip: '1100', city: 'Wien', country: 'AT', email: 'office@tb.at', gisa: '40014722' };
  const me: Json = { user_id: UID, role, name: LG ? 'Mateusz' : 'Taras', company: LG ? 'Gamma Transport' : 'Taras Bek Transport', phone: '436764853414', vat: LG ? 'PL1234567890' : 'ATU83988801', vat_status: 'ok', firm, ins_until: '2027-01-10', ins_company: 'Zurich', ins_file: { url: 'https://drive.google.com/file/d/p/view' }, terms_at: '2026-12-01T00:00:00Z', cancels: 0, v: 2, stars: { n: 0 } };
  const logist = { name: 'Mateusz', company: 'Gamma Transport', stars: { avg: 4.8, n: 6 }, vat: 'PL1234567890', phone: '48601234567', firm: { addr: 'ul. Łódzka 12', zip: '90-001', city: 'Łódź', country: 'PL' }, trust: { verified: true, cancels: 1, pay: { n: 3, ontime: 2, late: 1 } } };
  const driver = { id: 'd1', name: 'Taras', company: 'Taras Bek Transport', vehicle: 'Fiat Doblo', stars: { avg: 5, n: 2 }, vat: 'ATU83988801', phone: '436764853414', firm, trust: { verified: true, ins_until: '2027-05-31', cancels: 0 } };
  const load = (i: number, status: string, k: Json = {}): Json => Object.assign({ id: String(i).padStart(8, '0') + '-aaaa-bbbb-cccc-dddddddddddd', status, from_label: 'Viana do Castelo, PT', from_lat: 41.69, from_lng: -8.83, to_label: 'Lisboa, PT', to_lat: 38.72, to_lng: -9.14,
    from_addr: 'Rua da Indústria 5, Viana do Castelo', to_addr: 'Av. da Liberdade 100, Lisboa', km: 385, load_date: '2026-12-24', load_time: '11:00', unload_date: '2026-12-24', unload_time: '17:00', info: { cargo: 'Auto parts', qty: 2, pack: 'box', pay: 30 },
    priv: 'Ref. 88213', weight: 45, note: '', price: 350, agreed: 350, created_at: '2026-12-23T10:00:00Z', updated_at: '2026-12-23T10:00:00Z', direct: false, own: LG, bids: [], rated: null, order_ok_at: null, pod: null, inv: null, paid_at: null, delivered_at: null, other: LG ? driver : logist }, k);
  const mine = [
    load(1, 'taken'),
    load(5, 'loaded', { order_ok_at: '2026-12-23T11:00:00Z', pos_lat: 40.2, pos_lng: -8.4, pos_at: new Date().toISOString() }),
    load(2, 'delivered', { order_ok_at: '2026-12-01T10:00:00Z', pod: [{ url: 'https://drive.google.com/file/d/x/view', type: 'image/jpeg' }], delivered_at: '2026-11-20T15:00:00Z', load_date: '2026-11-19', from_label: 'Zaragoza, ES', to_label: 'Matosinhos, PT' }),
  ];
  if (LG) mine.unshift(load(3, 'open', { other: null, agreed: null, bids: [{ driver: 'd1', price: 340, name: 'Taras', vehicle: 'Fiat Doblo', stars: { avg: 5, n: 2 }, trust: driver.trust, busy: false, away: 12 }] }));
  const board = [Object.assign(load(4, 'open'), { company: 'Gamma Transport', stars: { avg: 4.8, n: 6 }, trust: logist.trust, my_bid: null, km: 290, price: 480, agreed: null, from_label: 'Porto, PT', to_label: 'Madrid, ES', own: false })];
  const rpc: Record<string, Json> = { tb_me: me, tb_me_set: me, tb_firm_set: me, tb_loads_mine: mine, tb_loads_board: LG ? [] : board, tb_partners_list: [], tb_logist_stats: { posted: 0, done: 0, sum: 0, km: 0, months: [], drivers: [] }, tb_logist_invoices: [], tb_market_stats: { drivers: 3, logists: 2, loads: 4 }, tb_ecmr_list: {}, tb_load_share: 'abcdefabcdefabcdefabcdef' };
  return { me, mine, board, rpc, load, driver, logist };
}
/* TomTom route answer with country and toll sections (Portugal → Spain) */
export const ROUTE = { routes: [{ summary: { lengthInMeters: 300000, travelTimeInSeconds: 12000 }, legs: [{ points: [{ latitude: 41.1, longitude: -8.6 }, { latitude: 41.3, longitude: -8.0 }, { latitude: 41.0, longitude: -6.0 }, { latitude: 40.4, longitude: -3.7 }] }],
  sections: [{ startPointIndex: 0, endPointIndex: 2, sectionType: 'COUNTRY', countryCode: 'PRT' }, { startPointIndex: 2, endPointIndex: 3, sectionType: 'COUNTRY', countryCode: 'ESP' }, { startPointIndex: 0, endPointIndex: 2, sectionType: 'TOLL_ROAD' }] }] };
