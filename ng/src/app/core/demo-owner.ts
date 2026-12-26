/* 🧪 Demo owner tools: made-up statistics, two ideas and two firms; changes stay in memory. */
import { Injectable } from '@angular/core';
import { type FirmCheck, type Idea, type OwnerStats } from '../lib/owner.model';
import { Owner } from './owner';

const DAY_MS = 864e5;
const day = (n: number) => new Date(Date.now() - n * DAY_MS).toISOString();

const STATS: OwnerStats = {
  at: new Date().toISOString(),
  totals: {
    users: 12,
    new7: 2,
    new30: 5,
    act1: 4,
    act7: 8,
    act30: 10,
    confirmed: 11,
    u_push: 7,
    u_trips: 9,
    u_exp: 8,
    u_status: 6,
    u_groups: 4,
    u_loads: 5,
    drivers: 10,
    logists: 2,
    trips: 240,
    km: 61250,
    expenses: 380,
  },
  loads: {
    total: 18,
    open: 3,
    active: 2,
    delivered: 12,
    cancelled: 1,
    bids: 25,
    ratings: 9,
    stars: 4.7,
  },
  people: [
    {
      name: 'Demo Driver',
      email: 'demo@example.com',
      role: 'driver',
      admin: true,
      active: new Date().toISOString(),
      created: day(60),
      trips: 120,
      km: 30500,
      expenses: 200,
      posted: 0,
      driven: 5,
      groups: 1,
      status: true,
      build: 57,
      push: true,
      lang: 'uk',
      confirmed: true,
    },
    {
      name: 'Anna',
      email: 'anna@example.com',
      company: 'Demo Logistik GmbH',
      role: 'logist',
      active: day(9),
      created: day(20),
      posted: 8,
      driven: 0,
      build: null,
      push: false,
      lang: 'de',
      confirmed: true,
    },
  ],
  activity: Array.from({ length: 14 }, (_, i) => ({
    d: day(13 - i).slice(0, 10),
    users: ((i * 3) % 7) + 1,
    edits: (i * 5) % 11,
  })),
  signups: Array.from({ length: 6 }, (_, i) => ({
    w: day((5 - i) * 7).slice(0, 10),
    n: i % 3,
  })),
  builds: [
    { b: 57, n: 7 },
    { b: 55, n: 2 },
    { b: null, n: 3 },
  ],
  langs: [
    { l: 'uk', n: 9 },
    { l: 'de', n: 3 },
  ],
  groups: 3,
  ideas: { total: 2, open: 1 },
};

@Injectable()
export class DemoOwner extends Owner {
  private list: Idea[] = [
    {
      id: 2,
      email: 'misha@example.com',
      text: 'Dark map in the planner, please',
      page: 'planer',
      created_at: day(1),
      done: false,
    },
    {
      id: 1,
      email: 'yaro@example.com',
      text: 'Export of expenses by country',
      page: 'ausgaben',
      created_at: day(5),
      done: true,
    },
  ];
  private firmsList: FirmCheck[] = [
    {
      id: 'f1',
      role: 'logist',
      company: 'Demo Logistik GmbH',
      vat: 'ATU76543210',
      status: 'review',
      note: 'no_name',
      name: 'Anna',
      phone: '4366012345',
      email: 'anna@example.com',
      loads: 3,
    },
    {
      id: 'f2',
      role: 'driver',
      company: 'Demo Transport',
      vat: 'ATU12345678',
      status: 'ok',
      note: 'vies',
      name: 'Demo Driver',
      phone: '436601234567',
      email: 'demo@example.com',
      loads: 5,
      ins_company: 'Zurich',
      ins_until: '2027-06-30',
    },
  ];
  override watchIdeas(): void {
    /* nobody sends ideas in the demo */
  }
  override async isOwner(): Promise<boolean> {
    return true;
  }
  override async stats(): Promise<OwnerStats> {
    return { ...STATS, at: new Date().toISOString() };
  }
  override async openIdeas(): Promise<number> {
    return this.list.filter((x) => !x.done).length;
  }
  override async ideas(): Promise<Idea[]> {
    return this.list.map((x) => ({ ...x }));
  }
  override async setDone(id: number, done: boolean): Promise<void> {
    this.list = this.list.map((x) => (x.id === id ? { ...x, done } : x));
  }
  override async removeIdea(id: number): Promise<void> {
    this.list = this.list.filter((x) => x.id !== id);
  }
  override async firms(): Promise<FirmCheck[]> {
    return this.firmsList.map((x) => ({ ...x }));
  }
  override async decide(user: string, ok: boolean): Promise<void> {
    this.firmsList = this.firmsList.map((x) =>
      x.id === user ? { ...x, status: ok ? 'ok' : x.status === 'ok' ? 'blocked' : 'no' } : x,
    );
  }
}
