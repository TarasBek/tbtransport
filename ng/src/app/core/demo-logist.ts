/* 🧪 Demo of the dispatcher's side: two own loads (one with offers), drivers, statistics, invoices. */
import { Injectable } from '@angular/core';
import { type Driver, type DriverInvoice, type Load, type LogistStats } from '../lib/loads.model';
import { LogistStore, type LogistData } from './logist-store';

const DAY = 864e5;
const day = (n: number): string => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const base = (o: Partial<Load>): Load => ({
  id: 'x',
  status: 'open',
  own: true,
  from_label: 'Wien, AT',
  to_label: 'Linz, AT',
  from_lat: 48.21,
  from_lng: 16.37,
  to_lat: 48.31,
  to_lng: 14.29,
  load_date: day(1),
  created_at: new Date().toISOString(),
  km: 185,
  price: 320,
  ...o,
});
const DRIVERS: Driver[] = [
  {
    id: 'd2',
    name: 'Oleh',
    vehicle: 'Sprinter',
    place: 'Wien',
    updated_at: new Date().toISOString(),
  },
];
const PARTNERS: Driver[] = [
  { id: 'd1', name: 'Misha', vehicle: 'Doblo', n: 4, stars: { avg: 4.9, n: 4 } },
];

@Injectable()
export class DemoLogist extends LogistStore {
  private state: LogistData = {
    mine: [
      base({
        id: 'l1',
        bids: [
          { driver: 'd1', name: 'Misha', price: 300, partner: true, vehicle: 'Doblo' },
          { driver: 'd2', name: 'Oleh', price: 340, away: 12 },
        ],
      }),
      base({
        id: 'l2',
        status: 'onway',
        from_label: 'Graz, AT',
        to_label: 'Wien, AT',
        agreed: 280,
        other: { id: 'd1', name: 'Misha', company: 'Bek Transport', phone: '436601234567' },
        order_ok_at: day(-1),
        pos_lat: 47.5,
        pos_lng: 15.9,
        pos_at: new Date().toISOString(),
      }),
    ],
    drivers: DRIVERS,
    partners: PARTNERS,
    unread: [],
  };

  override async load(): Promise<void> {
    /* what «drivers» changed meanwhile (browser tests): load id → fields */
    const x = JSON.parse(localStorage.getItem('tb_demo_lg') ?? '{}') as Record<
      string,
      Partial<Load>
    >;
    this.data.set({ ...this.state, mine: this.state.mine.map((l) => ({ ...l, ...x[l.id] })) });
  }
  override async stats(): Promise<LogistStats> {
    return {
      done: 12,
      sum: 4200,
      km: 3100,
      posted: 15,
      cancelled: 1,
      open_sum: 640,
      months: [
        { m: '2026-11', sum: 1900 },
        { m: '2026-12', sum: 2300 },
      ],
      drivers: [{ name: 'Misha', n: 8, sum: 2900 }],
    };
  }
  override async invoices(): Promise<DriverInvoice[]> {
    return [
      {
        id: 'l9',
        inv: { no: '2026-014', total: 280, due: day(10), date: day(-3) },
        company: 'Bek Transport',
        from_label: 'Graz',
        to_label: 'Wien',
        load_date: day(-4),
      },
    ];
  }
  override async accept(id: string, driver: string, price: number): Promise<unknown> {
    const b = this.state.mine.find((l) => l.id === id)?.bids?.find((x) => x.driver === driver);
    this.patch(id, {
      status: 'taken',
      agreed: price,
      bids: [],
      other: { id: driver, name: b?.name },
    });
    return null;
  }
  override async refuse(id: string, driver: string): Promise<unknown> {
    const l = this.state.mine.find((x) => x.id === id);
    this.patch(id, { bids: (l?.bids ?? []).filter((b) => b.driver !== driver) });
    return null;
  }
  override async counter(id: string, driver: string, price: number): Promise<unknown> {
    const l = this.state.mine.find((x) => x.id === id);
    this.patch(id, {
      bids: (l?.bids ?? []).map((b) => (b.driver === driver ? { ...b, counter: price } : b)),
    });
    return null;
  }
  override async partner(): Promise<unknown> {
    return null;
  }
  override async share(): Promise<string> {
    return 'demo';
  }
  override async post(p: unknown): Promise<unknown> {
    const x = p as Record<string, string | number>;
    this.state = {
      ...this.state,
      mine: [
        base({
          id: 'n' + this.state.mine.length,
          from_label: String(x['from']),
          to_label: String(x['to']),
          load_date: String(x['date']),
        }),
        ...this.state.mine,
      ],
    };
    return null;
  }
  override async paySent(): Promise<unknown> {
    return null;
  }

  private patch(id: string, p: Partial<Load>): void {
    this.state = {
      ...this.state,
      mine: this.state.mine.map((l) => (l.id === id ? { ...l, ...p } : l)),
    };
  }
}
