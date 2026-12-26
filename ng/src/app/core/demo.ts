/* 🧪 Demo mode: a made-up driver with sample records, kept in memory. Used by the demo build and the browser tests,
   so the app can be tried without an account and without sending anything anywhere. */
import { Injectable, signal } from '@angular/core';
import { Auth, type SignUp, type User } from './auth';
import { type MailLink } from '../lib/app-links';
import { Drive } from './drive';
import { StatusStore } from './status-store';
import { toStatus } from '../lib/status';
import { DocsStore, type DocList } from './docs-store';
import { type DocRow } from './offline-db';

const DEMO_USER: User = { id: 'demo', email: 'demo@tbtransport.online' };

@Injectable()
export class DemoAuth extends Auth {
  private readonly current = signal<User | null | undefined>(DEMO_USER);
  readonly user = this.current.asReadonly();
  async signInWithPassword(): Promise<void> {
    this.current.set(DEMO_USER);
  }
  async signInWithGoogle(): Promise<void> {
    this.current.set(DEMO_USER);
  }
  /** the demo makes no accounts: a new one is «confirm by e-mail» */
  async signUp(email: string): Promise<SignUp> {
    return email.startsWith('exists@') ? 'exists' : 'confirm';
  }
  async resetPassword(): Promise<void> {
    /* nothing is sent in the demo */
  }
  /** the demo «opens» any link that has a code or tokens */
  async openMailLink(link: MailLink): Promise<boolean> {
    return !link.error && (!!link.code || !!link.tokens);
  }
  async setPassword(): Promise<void> {
    /* no accounts in the demo */
  }
  async signOut(): Promise<void> {
    this.current.set(null);
  }
}

/** sample rows per page; a test can put its own in `window.TB_DEMO` before the app starts */
declare global {
  interface Window {
    TB_DEMO?: Record<string, DocRow[]>;
  }
}
const SAMPLE: Record<string, DocRow[]> = {
  fahrtenbuch: [
    {
      id: 't1',
      data: {
        date: '2026-12-22',
        from: 'Linz, AT',
        fromA: '',
        to: 'München, DE',
        toA: '',
        km: 236,
        price: 420,
        client: 'Gamma Transport',
        paid: false,
        note: '',
        via: [],
      },
    },
    {
      id: 't2',
      data: {
        date: '2026-12-15',
        from: 'Wien, AT',
        fromA: '',
        to: 'Bratislava, SK',
        toA: '',
        km: 80,
        price: 180,
        client: 'Spedition XY',
        paid: true,
        note: 'CMR 4471',
        via: [],
      },
    },
    { id: 'logists', data: { list: ['Gamma Transport'] } },
  ],
  ausgaben: [
    {
      id: 'e1',
      data: {
        date: '2026-12-20',
        cat: 'Diesel',
        vendor: 'OMV Wien',
        amount: 84.5,
        vat: 20,
        liters: 52.3,
        pay: 'Karte',
        odo: 123456,
        note: '',
        vr: true,
        created: '2026-12-20T10:00:00Z',
      },
    },
    {
      id: 'e2',
      data: {
        date: '2026-12-18',
        cat: 'Parken',
        vendor: 'Garage',
        amount: 12,
        vat: 20,
        pay: 'Bar',
        vr: true,
        created: '2026-12-18T10:00:00Z',
      },
    },
    {
      id: 'e3',
      data: {
        date: '2026-11-30',
        cat: 'Spesen/Essen',
        vendor: '',
        amount: 18.9,
        vat: 10,
        pay: 'Karte',
        vr: false,
        created: '2026-11-30T10:00:00Z',
      },
    },
  ],
};

@Injectable()
export class DemoDocs extends DocsStore {
  private readonly lists = new Map<string, ReturnType<typeof signal<DocRow[] | null>>>();
  private readonly noError = signal<string | null>(null).asReadonly();

  list(ns: string): DocList {
    return { rows: this.entry(ns).asReadonly(), error: this.noError };
  }
  async put(ns: string, id: string, data: unknown): Promise<void> {
    this.entry(ns).update((rows) => [
      ...(rows ?? []).filter((r) => r.id !== id),
      { id, data: structuredClone(data) },
    ]);
  }
  async remove(ns: string, id: string): Promise<void> {
    this.entry(ns).update((rows) => (rows ?? []).filter((r) => r.id !== id));
  }
  private entry(ns: string): ReturnType<typeof signal<DocRow[] | null>> {
    let e = this.lists.get(ns);
    if (!e) {
      e = signal<DocRow[] | null>(structuredClone((window.TB_DEMO ?? SAMPLE)[ns] ?? []));
      this.lists.set(ns, e);
    }
    return e;
  }
}

/** the demo has no Google Drive: photos ask to connect it, and connecting is not possible here */
@Injectable()
export class DemoDrive extends Drive {
  override async accessToken(): Promise<string | null> {
    return null;
  }
  override async connectUrl(): Promise<string> {
    throw new Error('demo');
  }
}

/** the demo driver's status: free in Vienna, one trip planned */
@Injectable()
export class DemoStatusStore extends StatusStore {
  override async load(): Promise<void> {
    this.link.set('https://tbtransport.online/?u=demo');
    this.state.set(
      toStatus({
        name: 'Demo Driver',
        company: 'Demo Transport',
        status: 'free',
        currentLocation: 'Wien, AT',
        freeCity: 'Wien, AT',
        phone: '+43 600 000000',
        vehicle: {
          model: 'Fiat Doblò Maxi',
          payload: '960',
          length: '217',
          width: '171',
          height: '130',
          pallets: '2',
        },
        plan: [
          {
            kind: 'trip',
            from: 'Wien, AT',
            to: 'München, DE',
            start: '2027-01-05',
            end: '2027-01-05',
            note: '',
            addl: 'no',
          },
        ],
        speaks: ['UA', 'EN', 'DE'],
      }),
    );
  }
  override async save(s: Parameters<StatusStore['save']>[0]): Promise<void> {
    this.state.set({ ...s, updated: new Date().toISOString() });
  }
}
