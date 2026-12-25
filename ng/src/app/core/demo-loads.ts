/* 🧪 Demo of the loads exchange: a few open loads near Vienna and one running load; all in memory. */
import { Injectable } from '@angular/core';
import { type Load } from '../lib/loads.model';
import { type HistoryEvent } from '../lib/load-history';
import { LoadsStore, type Alert, type EcmrSigs, type LoadsData, type Reviews } from './loads-store';

const DAY = 864e5;
const day = (n: number): string => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const base = (o: Partial<Load>): Load => ({
  id: 'x',
  status: 'open',
  from_label: 'Wien, AT',
  to_label: 'München, DE',
  from_lat: 48.21,
  from_lng: 16.37,
  to_lat: 48.14,
  to_lng: 11.58,
  load_date: day(1),
  created_at: new Date().toISOString(),
  ...o,
});
const BOARD: Load[] = [
  base({
    id: 'b1',
    price: 690,
    km: 435,
    weight: 800,
    company: 'Spedition XY',
    info: { cargo: 'Papier', qty: 4, pack: 'euro', l: 120, w: 80, pay: 30, body: 'van' },
    stars: { avg: 4.8, n: 12 },
    trust: { done: 14, verified: true, pay: { n: 9, ontime: 9 } },
  }),
  base({
    id: 'b2',
    from_label: 'Wiener Neustadt, AT',
    to_label: 'Graz, AT',
    from_lat: 47.81,
    from_lng: 16.24,
    to_lat: 47.07,
    to_lng: 15.44,
    price: 240,
    km: 150,
    weight: 350,
    company: 'Gamma Transport',
    direct: true,
    info: { pay: 14 },
  }),
  base({
    id: 'b3',
    from_label: 'Linz, AT',
    to_label: 'Praha, CZ',
    from_lat: 48.31,
    from_lng: 14.29,
    to_lat: 50.08,
    to_lng: 14.43,
    km: 260,
    weight: 1100,
    company: 'Delta Log',
    load_date: day(3),
  }),
];
const MINE: Load[] = [
  base({
    id: 'm1',
    status: 'taken',
    from_label: 'Bratislava, SK',
    to_label: 'Budapest, HU',
    from_lat: 48.15,
    from_lng: 17.11,
    to_lat: 47.5,
    to_lng: 19.04,
    agreed: 380,
    km: 200,
    other: { company: 'Spedition XY', name: 'Anna', phone: '436601234567' },
  }),
];

@Injectable()
export class DemoLoads extends LoadsStore {
  private state: LoadsData = {
    mine: MINE,
    board: BOARD,
    free: null,
    lost: [],
    unread: [],
    fleet: { crew: [{ id: 'c1', name: 'Andrii', vehicle: 'Sprinter W-5555' }], code: 'AB12CD34' },
  };
  private alertList: Alert[] = [];

  override async load(): Promise<void> {
    this.data.set({ ...this.state });
  }
  override async take(id: string, price: number): Promise<unknown> {
    const l = this.state.board.find((x) => x.id === id);
    if (l?.direct) this.move(l, { status: 'taken', agreed: price, other: { company: l.company } });
    else this.patch(id, { my_bid: price });
    return null;
  }
  override async bid(id: string, price: number): Promise<unknown> {
    return this.patch(id, { my_bid: price, my_bid_no: false });
  }
  override async unbid(id: string): Promise<unknown> {
    return this.patch(id, { my_bid: null });
  }
  override async decline(id: string): Promise<unknown> {
    this.state = { ...this.state, board: this.state.board.filter((l) => l.id !== id) };
    return null;
  }
  override async orderOk(id: string): Promise<unknown> {
    return this.patchMine(id, { order_ok_at: new Date().toISOString() });
  }
  override async step(id: string, status: string): Promise<unknown> {
    return this.patchMine(id, { status: status as Load['status'] });
  }
  override async cancel(id: string): Promise<unknown> {
    this.state = { ...this.state, mine: this.state.mine.filter((l) => l.id !== id) };
    return null;
  }
  override async rate(id: string, stars: number): Promise<unknown> {
    return this.patchMine(id, { rated: stars });
  }
  override async free(
    at: [number, number] | null,
    _place: string,
    hours: number,
  ): Promise<unknown> {
    this.state = { ...this.state, free: hours && at ? { place: 'Wien' } : null };
    return null;
  }
  override async alerts(): Promise<Alert[]> {
    return this.alertList;
  }
  override async addAlert(a: Omit<Alert, 'id'>): Promise<unknown> {
    this.alertList = [...this.alertList, { ...a, id: this.alertList.length + 1 }];
    return null;
  }
  override async delAlert(id: number): Promise<unknown> {
    this.alertList = this.alertList.filter((a) => a.id !== id);
    return null;
  }
  override async history(): Promise<HistoryEvent[]> {
    return [
      { kind: 'posted', at: day(-2) + 'T09:00' },
      { kind: 'taken', at: day(-1) + 'T10:30', data: { price: 380 } },
    ];
  }
  override async pod(id: string, files: { url: string; type: string }[]): Promise<unknown> {
    return this.patchMine(id, { pod: files });
  }
  override async invoice(id: string, inv: unknown): Promise<unknown> {
    return this.patchMine(id, { inv: inv as Load['inv'] });
  }
  override async ecmr(): Promise<EcmrSigs> {
    return {
      sender: {
        signed: new Date().toISOString(),
        name: 'Hans Lager',
        company: 'Lager AG',
        geo: { lat: 48.15, lng: 17.11 },
        strokes: [
          [
            [50, 300],
            [300, 80],
            [520, 320],
            [900, 100],
          ],
        ],
      },
    };
  }
  override async ecmrToken(): Promise<string> {
    return 'demo-token';
  }
  override async crew(id: string, driver: string | null): Promise<unknown> {
    return this.patchMine(id, { crew_of: driver ? { id: driver, name: 'Andrii' } : null });
  }
  override async fleetCode(): Promise<unknown> {
    this.state = { ...this.state, fleet: { ...this.state.fleet, code: 'NEW12345' } };
    return null;
  }
  override async reviews(): Promise<Reviews | null> {
    return { stars: { avg: 4.8, n: 12 }, list: [{ stars: 5, text: 'Alles pünktlich' }] };
  }

  private patch(id: string, p: Partial<Load>): null {
    this.state = {
      ...this.state,
      board: this.state.board.map((l) => (l.id === id ? { ...l, ...p } : l)),
    };
    return null;
  }
  private patchMine(id: string, p: Partial<Load>): null {
    this.state = {
      ...this.state,
      mine: this.state.mine.map((l) => (l.id === id ? { ...l, ...p } : l)),
    };
    return null;
  }
  private move(l: Load, p: Partial<Load>): void {
    this.state = {
      ...this.state,
      board: this.state.board.filter((x) => x.id !== l.id),
      mine: [{ ...l, ...p, direct: false }, ...this.state.mine],
    };
  }
}
