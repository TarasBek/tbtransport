/* 👀 The logists' page (the public status link ?s=code or ?u=id): the driver's status, map, days, plan, van and
   contact, read-only, without an account. The same page the old status.html drew. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Cities } from '../../core/cities';
import { I18n, LANGS, type Lang } from '../../core/i18n';
import { PublicStatus } from '../../core/public-status';
import { todayIso, timeAgo } from '../../lib/dates';
import { mapScene } from '../../lib/eu-map';
import { effective, type StatusState } from '../../lib/status';
import { digits, upcoming } from '../../lib/status-view';
import { TbDatePipe } from '../../shared/pipes/date.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { ViewContact } from './facts/view-contact';
import { ViewVan } from './facts/view-van';
import { ViewDays } from './days/view-days';
import { ViewHero } from './hero/view-hero';
import { ViewMap } from './map/view-map';
import { ViewOffer } from './offer/view-offer';
import { ViewPlan } from './plan/view-plan';

/** the page moves on by itself (the van on its trip, «updated … ago») */
const TICK_MS = 60_000;

@Component({
  selector: 'tb-view-page',
  templateUrl: './view.page.html',
  styleUrl: './view.page.css',
  imports: [
    TPipe,
    TbDatePipe,
    ViewHero,
    ViewMap,
    ViewDays,
    ViewPlan,
    ViewOffer,
    ViewVan,
    ViewContact,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewPage {
  private readonly api = inject(PublicStatus);
  private readonly cities = inject(Cities);
  private readonly i18n = inject(I18n);
  /** ?s=code (a link that can be replaced) or ?u=id (old links) */
  readonly s = input('');
  readonly u = input('');

  protected readonly langs = LANGS.map(([code]) => ({
    code,
    short: code === 'uk' ? 'UA' : code.toUpperCase(),
  }));
  protected readonly lang = this.i18n.lang;
  protected readonly state = signal<StatusState | null | undefined>(undefined);
  protected readonly now = signal(Date.now());
  protected readonly towns = this.cities.list;
  protected readonly today = computed(() => (this.now(), todayIso()));
  protected readonly eff = computed(() => {
    const s = this.state();
    return s ? effective(s, this.today()) : null;
  });
  protected readonly plan = computed(() => {
    const s = this.state();
    return s ? upcoming(s, this.today()) : [];
  });
  protected readonly scene = computed(() => {
    const s = this.state(),
      e = this.eff();
    return s && e ? mapScene(e, s, this.cities.list(), this.now()) : null;
  });
  protected readonly phone = computed(() => digits(this.state()?.phone ?? ''));
  /** the trip, when the driver takes an additional load on it */
  protected readonly extraRoute = computed(() => {
    const e = this.eff();
    if (!e || e.status === 'free' || e.addl !== 'yes') return '';
    return e.trip
      ? e.trip.from + ' → ' + e.trip.to
      : (e.currentLocation ?? '') + (e.freeCity ? ' → ' + e.freeCity : '');
  });
  protected readonly ago = computed(() =>
    timeAgo(this.state()?.updated ?? '', this.now(), this.i18n.locale),
  );

  constructor() {
    void this.cities.load();
    effect(() => void this.load(this.s(), this.u()));
    const tick = setInterval(() => this.now.set(Date.now()), TICK_MS);
    const back = (): void => {
      if (document.visibilityState === 'visible') void this.load(this.s(), this.u());
    };
    document.addEventListener('visibilitychange', back);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
    });
  }

  protected setLang(l: Lang): void {
    if (l !== this.lang) this.i18n.setLang(l);
  }

  private async load(token: string, uid: string): Promise<void> {
    if (!token && !uid) return this.state.set(null);
    try {
      this.state.set(await this.api.read(token, uid));
      this.now.set(Date.now());
    } catch {
      if (this.state() === undefined)
        this.state.set(null); /* keep what is shown when a reload fails */
    }
  }
}
