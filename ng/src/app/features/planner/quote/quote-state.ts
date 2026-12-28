/* 💬 «Text from a dispatcher»: read it, find the places, ask TomTom for both legs, keep what the driver corrects. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { Cities } from '../../../core/cities';
import { DocsStore } from '../../../core/docs-store';
import { MapyApi } from '../../../core/mapy-api';
import { PlannerApi } from '../../../core/planner-api';
import { StatusStore } from '../../../core/status-store';
import { KEYS, LocalSettings } from '../../../core/storage';
import { type LatLng } from '../../../lib/km';
import { norm } from '../../../lib/trips';
import { isoDate } from '../../../lib/dates';
import { driverCosts } from '../../../lib/loads';
import { calcRoute } from '../../../lib/planner/choose';
import { type Place } from '../../../lib/planner/model';
import { parseOffer, type Offer, type Spot } from '../../../lib/quote/offer';
import {
  costs,
  HARD,
  missing,
  priceFor,
  problems,
  timing,
  vanOf,
  withRests,
  type Leg,
} from '../../../lib/quote/quote';
import { no, yes, type ReplyLang } from '../../../lib/quote/reply';
import { PlannerCfg } from '../planner-cfg';
import { errKey } from '../planner-errors';

const DEFAULT_RATE = 0.65;

@Injectable()
export class QuoteState {
  private readonly api = inject(PlannerApi);
  private readonly cities = inject(Cities);
  private readonly docs = inject(DocsStore);
  private readonly ls = inject(LocalSettings);
  private readonly status = inject(StatusStore);
  private readonly cfg = inject(PlannerCfg);
  private readonly mapy = inject(MapyApi);
  private seq = 0;

  readonly offer = signal<Offer | null>(null);
  readonly from = signal<Place | null>(null);
  readonly to = signal<Place | null>(null);
  readonly me = signal<Place | null>(null);
  readonly empty = signal<Leg | null>(null);
  readonly loaded = signal<Leg | null>(null);
  readonly busy = signal(false);
  /** a translation key */
  readonly err = signal('');
  readonly rate = signal(Number(this.ls.get(KEYS.quoteRate)) || DEFAULT_RATE);
  /** the price typed by hand; null = € per km */
  readonly own = signal<number | null>(null);
  readonly lang = signal<ReplyLang>('en');
  private readonly now = signal(new Date());

  readonly van = computed(() => {
    const s = this.status.state();
    return s ? vanOf(s.vehicle) : null;
  });
  readonly noVan = computed(() => {
    const v = this.van();
    return !!v && !v.kg && !v.l;
  });
  readonly reasons = computed(() => {
    const o = this.offer(),
      v = this.van();
    return o && v ? problems(o, v) : [];
  });
  readonly fits = computed(() => !this.reasons().some((r) => HARD.includes(r.key)));
  readonly missing = computed(() => {
    const o = this.offer();
    return o ? missing(o) : [];
  });
  readonly time = computed(() => {
    const o = this.offer();
    return o ? timing(o, this.empty(), this.loaded(), this.now()) : null;
  });
  private readonly dieselKm = computed(() => {
    const c = driverCosts(
      (this.docs.list('fahrtenbuch').rows() ?? []).map((r) => r.data as { date?: string }),
      (this.docs.list('ausgaben').rows() ?? []).map((r) => r.data as { date?: string }),
    );
    return (c.cons / 100) * c.lp;
  });
  readonly money = computed(() => {
    const l = this.loaded();
    return l ? costs(this.empty(), l, this.dieselKm()) : null;
  });
  readonly price = computed(() => {
    const l = this.loaded();
    return this.own() ?? (l ? priceFor(l.km, this.rate()) : 0);
  });
  readonly left = computed(() => this.price() - (this.money()?.all ?? 0));
  readonly reply = computed(() => {
    const l = this.loaded(),
      v = this.van(),
      e = this.empty();
    if (!v) return '';
    if (!this.fits()) return no(v, this.lang());
    if (!l) return '';
    return yes(
      {
        from: this.from()?.label ?? '',
        to: this.to()?.label ?? '',
        lt: e ? withRests(e.min) : null,
        tt: withRests(l.min),
        price: this.price(),
        van: this.status.state()?.vehicle.model ?? '',
        size: v,
        missing: this.missing(),
      },
      this.lang(),
    );
  });

  /** the whole message at once: text → places → both legs */
  async read(text: string): Promise<void> {
    const mine = ++this.seq;
    this.busy.set(true);
    this.err.set('');
    this.own.set(null);
    this.me.set(null); /* he may have driven on since the last message */
    this.clearRoute();
    if (!this.status.state()) void this.status.load().catch(() => undefined);
    await this.cities.load();
    const list = this.cities.list();
    const o = parseOffer(
      text,
      isoDate(new Date()),
      (name) => list.find((c) => c.k === norm(name) || c.ka === norm(name))?.c ?? '',
    );
    this.offer.set(o);
    try {
      const [from, to] = await Promise.all([this.find(o.from), this.find(o.to)]);
      if (mine !== this.seq) return;
      this.from.set(from);
      this.to.set(to);
      if (!from || !to) this.err.set('pl.q.noPlace');
    } catch (e) {
      if (mine === this.seq) this.err.set(errKey(e, 'pl.err.tt'));
    }
    if (mine === this.seq) await this.route();
  }

  setPlace(which: 'from' | 'to', p: Place | null): void {
    this[which].set(p);
    this.clearRoute();
    if (this.from() && this.to()) void this.route();
  }
  patch(o: Partial<Offer>): void {
    this.offer.update((x) => (x ? { ...x, ...o } : x));
  }
  setRate(v: number): void {
    this.rate.set(v);
    this.own.set(null);
    this.ls.set(KEYS.quoteRate, String(v));
  }

  private find(s: Spot | null): Promise<Place | null> {
    return s ? this.api.find(s) : Promise.resolve(null);
  }
  private clearRoute(): void {
    this.empty.set(null);
    this.loaded.set(null);
  }

  private async route(): Promise<void> {
    const from = this.from(),
      to = this.to(),
      mine = ++this.seq;
    if (!from || !to) return this.busy.set(false);
    this.busy.set(true);
    this.err.set('');
    try {
      /* without GPS the load is still counted, only from its own loading place */
      const me = this.me() ?? (await this.api.here().catch(() => null));
      const [loaded, empty] = await Promise.all([
        this.leg(from, to),
        me ? this.leg(me, from).catch(() => null) : null,
      ]);
      if (mine !== this.seq) return;
      this.me.set(me);
      this.now.set(new Date());
      this.loaded.set(loaded);
      this.empty.set(empty);
    } catch (e) {
      if (mine === this.seq) this.err.set(errKey(e, 'pl.err.noRoute'));
    }
    if (mine === this.seq) this.busy.set(false);
  }

  /** the same choice as in the planner («auto»), so the price is counted for the road he will drive */
  private async leg(from: Place, to: Place): Promise<Leg> {
    const x = {
      from,
      to,
      via: null,
      mode: 'auto' as const,
      days: '',
      noCC: {},
      cfg: this.cfg.cfg(),
      now: new Date(),
      fr: await this.api.frTolls(),
      mapy: (pts: LatLng[]) => this.mapy.road(pts),
    };
    const { best } = await calcRoute(x, (a) => this.api.route(a), true);
    return { km: Math.round(best.km), toll: best.toll, min: Math.round(best.min) };
  }
}
