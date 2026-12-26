/* 🧪 Demo versions of the Cabinet services: everything stays in memory, nothing goes to the cloud. */
import { Injectable, computed, inject } from '@angular/core';
import { Account } from './account';
import { Firm, type Bank, type FirmFields } from './firm';
import { MeService, ROLE_KEY, type Me } from './me';
import { PartsStore, type Garage, type Part } from './parts-store';

const DEMO_CODE = 'DEMO42';

@Injectable()
export class DemoAccount extends Account {
  override async providers(): Promise<{ google: boolean; password: boolean; email: string }> {
    return { google: false, password: true, email: 'demo@tbtransport.online' };
  }
  override async setPassword(): Promise<void> {
    /* demo: nothing to change */
  }
  override async signOut(): Promise<void> {
    /* demo: stays signed in */
  }
  override async deleteForever(): Promise<void> {
    throw new Error('demo');
  }
  override async sendIdea(): Promise<void> {
    /* demo: the idea goes nowhere */
  }
}

@Injectable()
export class DemoMe extends MeService {
  constructor() {
    super();
    this.me.set({
      role: localStorage.getItem(ROLE_KEY) === 'logist' ? 'logist' : 'driver', // a test can open the dispatcher's side
      name: 'Demo Driver',
      phone: '436601234567',
      vehicle: 'Fiat Doblo',
      company: 'Demo Transport',
      vat: 'ATU12345678',
      vat_status: 'ok',
      firm: { addr: 'Hauptstraße 1', zip: '1100', city: 'Wien', country: 'AT' },
    });
  }
  override async save(v: {
    name: string;
    company: string;
    phone: string;
    vehicle: string;
  }): Promise<Me> {
    const me: Me = { ...this.me(), ...v };
    this.me.set(me);
    return me;
  }
  /** the demo shows the driver / dispatcher switch to everyone */
  override readonly canSwitchRole = computed(() => true);
  override async setRole(role: 'driver' | 'logist'): Promise<void> {
    this.me.set({ ...this.me(), role });
    localStorage.setItem(ROLE_KEY, role);
  }
  override async refStats(): Promise<{ n: number; active?: number }> {
    return { n: 2, active: 1 };
  }
}

@Injectable()
export class DemoParts extends PartsStore {
  private list: Part[] = [
    {
      id: 'p1',
      cat: 'oil',
      name: 'Motoröl 5W-30',
      model: 'Castrol Edge 5L',
      shop: 'ATU',
      price: '54,90',
      date: '2026-11-02',
      km: '182400',
    },
    {
      id: 'p2',
      cat: 'brakes',
      name: 'Bremsbeläge vorne',
      model: 'ATE 13.0460-2816.2',
      oe: '77366584',
      shop: 'Autodoc',
      price: '39,50',
      date: '2026-09-15',
      km: '176900',
    },
  ];
  override async load(): Promise<void> {
    this.parts.set([...this.list].sort((a, b) => String(b.date).localeCompare(String(a.date))));
  }
  override async save(id: string, d: Omit<Part, 'id'>): Promise<void> {
    this.list = [...this.list.filter((p) => p.id !== id), { id, ...d }];
    await this.load();
  }
  override async remove(id: string): Promise<void> {
    this.list = this.list.filter((p) => p.id !== id);
    await this.load();
  }
  override async createGarage(): Promise<string> {
    const g: Garage = { id: 'g1', code: DEMO_CODE, others: [] };
    this.garage.set(g);
    return g.code;
  }
  override async joinGarage(code: string): Promise<void> {
    this.garage.set({ id: 'g1', code, others: ['friend@example.com'] });
  }
  override async leaveGarage(): Promise<void> {
    this.garage.set(null);
  }
}

@Injectable()
export class DemoFirm extends Firm {
  private kept: Bank = {};
  private readonly people = inject(MeService);
  override bank(): Bank {
    return this.kept;
  }
  override async saveBank(b: Bank): Promise<void> {
    this.kept = b;
  }
  override async refresh(): Promise<Me | null> {
    return this.people.me();
  }
  override async save(f: FirmFields): Promise<Me> {
    const { company, ins_company, ins_until, ...firm } = f;
    const me: Me = { ...this.people.me(), company, ins_company, ins_until, firm };
    this.people.me.set(me);
    return me;
  }
  override async applyVat(vat: string): Promise<Me | null> {
    const me: Me = { ...this.people.me(), vat, vat_status: 'ok' };
    this.people.me.set(me);
    return me;
  }
  override async dates(): Promise<void> {
    /* demo: kept nowhere */
  }
}
