/* The driver's questions on the loads exchange: take, own price, step, cancel, rate, «I am free», alerts.
   Each flow asks, calls the store and tells what happened. Texts as in the old app. */
import { Injectable, inject } from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { errorCode, isNetworkError } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { LoadsStore } from '../../core/loads-store';
import { Toasts } from '../../core/toasts';
import { errKey, orderNo, tripIdOf, tripOfLoad } from '../../lib/loads';
import { type Load } from '../../lib/loads.model';
import { formatEur0, parseNum } from '../../lib/money';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Router } from '@angular/router';
import { MeService } from '../../core/me';
import { Background } from '../../core/background';

const MAX_STARS = 5;
const GOOD_STARS = 4;

@Injectable()
export class LoadFlows {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocsStore);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  private readonly meService = inject(MeService);
  private readonly router = inject(Router);
  private readonly bg = inject(Background);
  private readonly t = (k: string, p?: Record<string, string | number>): string =>
    this.i18n.t(k, p);
  private readonly eur = (n: unknown): string => formatEur0(Number(n) || 0, this.i18n.locale);

  /** runs a database call; a failure is shown in a window. → true when it worked */
  async act(work: () => Promise<unknown>, done?: string): Promise<boolean> {
    try {
      await work();
      if (done) this.toasts.show(done);
      return true;
    } catch (e) {
      const code = errorCode(e);
      await this.say(errKey(code) ?? (isNetworkError(e) ? 'loads.err.net' : 'loads.err.other'));
      return false;
    }
  }

  /** before the first offer: name and phone (a dispatcher also a firm), then the exchange terms once */
  async ready(logist = false): Promise<boolean> {
    const me = this.meService.me() ?? (await this.meService.load().catch(() => null));
    if (!me?.phone || !me.name || (logist && !me.company)) {
      const go = await this.dialogs.confirm({
        icon: '👤',
        title: this.t('loads.ready.title'),
        text: this.t('loads.ready.text'),
        ok: this.t('docs.fillFirm'),
        cancel: this.t('common.cancel'),
      });
      if (go) await this.router.navigateByUrl('/cabinet/profile');
      return false;
    }
    if (me.terms_at || !('terms_at' in me)) return true;
    const ok = await this.dialogs.confirm({
      icon: '📜',
      title: this.t('loads.terms.title'),
      text: this.t('loads.terms.text'),
      note: this.t('loads.terms.more'),
      ok: this.t('loads.terms.ok'),
      cancel: this.t('loads.terms.later'),
    });
    if (!ok) return false;
    return this.act(() =>
      this.store
        .rpc('tb_terms_ok')
        .then(() => this.meService.me.set({ ...me, terms_at: new Date().toISOString() })),
    );
  }

  /** → true when the load is now the driver's (a personal offer), false when only offered */
  async take(l: Load): Promise<boolean | null> {
    if (!(await this.ready())) return null;
    const ok = await this.confirm(
      this.t('loads.takeFor', { p: this.eur(l.price) }),
      l.from_label +
        ' → ' +
        l.to_label +
        '\n\n' +
        this.t(l.direct ? 'loads.takeDirect' : 'loads.takeBoard'),
      'loads.take',
    );
    if (!ok) return null;
    const done = await this.act(
      () => this.store.take(l.id, Number(l.price)),
      l.direct ? 'loads.yours' : 'loads.sent',
    );
    return done ? !!l.direct : null;
  }

  async bid(l: Load): Promise<boolean> {
    if (!(await this.ready())) return false;
    const t = await this.dialogs.prompt({
      title: this.t('loads.bid.title'),
      text: this.t('loads.bid.text'),
      value: l.my_bid ? String(Number(l.my_bid)) : '',
      placeholder: '900',
      ok: this.t('loads.bid.ok'),
      cancel: this.t('common.cancel'),
    });
    if (t === null) return false;
    const n = parseNum(t);
    if (!n) return this.say('loads.bid.bad').then(() => false);
    return this.act(() => this.store.bid(l.id, n), 'loads.bid.sent');
  }

  async counter(l: Load): Promise<boolean> {
    const ok = await this.confirm(
      this.t('loads.takeFor', { p: this.eur(l.my_counter) }),
      l.from_label + ' → ' + l.to_label + '\n\n' + this.t('loads.counterText'),
      'loads.take',
    );
    return ok && this.act(() => this.store.counterOk(l.id, Number(l.my_counter)), 'loads.yours');
  }

  async decline(l: Load): Promise<boolean> {
    const ok = await this.danger(this.t('loads.refuseTitle'), '', 'loads.refuseOk');
    return ok && this.act(() => this.store.decline(l.id));
  }

  unbid(l: Load): Promise<boolean> {
    return this.act(() => this.store.unbid(l.id));
  }

  async orderOk(l: Load, andGo: boolean): Promise<boolean> {
    const ok = await this.confirm(
      '✍️ ' + this.t(andGo ? 'loads.orderFirst' : 'loads.orderOkTitle'),
      orderNo(l) +
        '\n' +
        l.from_label +
        ' → ' +
        l.to_label +
        ' · ' +
        this.eur(l.agreed || l.price) +
        '\n\n' +
        this.t('loads.orderText'),
      andGo ? 'loads.orderGo' : 'loads.orderOkBtn',
    );
    return ok && this.act(() => this.store.orderOk(l.id), andGo ? undefined : 'loads.orderDone');
  }

  /** the next step; a delivered load becomes a trip in the logbook. → the new status, or null */
  async step(l: Load, to: string): Promise<string | null> {
    if (l.status === 'taken' && !l.order_ok_at && !(await this.orderOk(l, true))) return null;
    if (!(await this.act(() => this.store.step(l.id, to)))) return null;
    if (to === 'delivered') await this.tripSync(l);
    if (to === 'loaded') await this.showWhileLoaded();
    return to;
  }

  /** while the load is in the vehicle the dispatcher sees the driver, also with the app closed (Android) */
  private async showWhileLoaded(): Promise<void> {
    if (!this.bg.available || (await this.bg.runs())) return;
    const ok = await this.dialogs.confirm({
      icon: '📡',
      title: this.t('loads.live.title'),
      text: this.t('loads.live.text'),
      ok: this.t('grp.bgAsk.ok'),
      cancel: this.t('grp.bgAsk.no'),
    });
    if (ok) await this.act(() => this.bg.start(this.liveTexts(), true));
  }
  private liveTexts(): Record<string, string> {
    return {
      title: this.t('loads.live.notify'),
      body: this.t('loads.live.notifyBody'),
      stop: this.t('grp.bg.stop'),
      chBg: this.t('grp.bg.chBg'),
      chNear: this.t('grp.bg.chNear'),
      near: this.t('grp.bg.near1') + ': {name}, ~{km} km',
      nearBody: this.t('grp.bg.nearBody'),
    };
  }

  /** who of my fleet drives the load: the driver gets the trip without the price */
  crew(l: Load, driver: string | null): Promise<boolean> {
    return this.act(() => this.store.crew(l.id, driver), driver ? 'fleet.sent' : 'firm.saved');
  }

  async cancel(l: Load): Promise<boolean> {
    const ok = await this.danger(
      this.t('loads.refuseTitle'),
      this.t('loads.refuseText'),
      'loads.refuseOk',
    );
    return ok && this.act(() => this.store.cancel(l.id));
  }

  async rate(l: Load, stars: number): Promise<boolean> {
    const n = Math.min(MAX_STARS, Math.max(1, stars));
    const text = await this.dialogs.prompt({
      title: '★'.repeat(n) + '☆'.repeat(MAX_STARS - n),
      text: this.t('loads.rateText'),
      placeholder: this.t(n >= GOOD_STARS ? 'loads.rateGood' : 'loads.rateBad'),
      ok: this.t('loads.rateSend'),
      cancel: this.t('loads.rateSkip'),
    });
    return this.act(() => this.store.rate(l.id, n, text || null), 'loads.rateThanks');
  }

  async paid(l: Load, yes: boolean): Promise<boolean> {
    const ok = await this.act(
      () => this.store.paid(l.id, yes),
      yes ? 'loads.markedPaid' : undefined,
    );
    if (ok) await this.tripSync(l, { paid: yes });
    return ok;
  }

  async reviews(l: Load): Promise<void> {
    const r = await this.store.reviews(l.id).catch(() => null);
    if (!r) return;
    const s = r.stars,
      head = s?.n
        ? '⭐ ' + Number(s.avg).toFixed(1) + ' · ' + this.t('loads.ratings', { n: s.n })
        : '⭐ ' + this.t('loads.noStars');
    const list = (r.list ?? [])
      .map((x) => '★'.repeat(x.stars) + (x.text ? ' – ' + x.text : ''))
      .join('\n');
    await this.dialogs.confirm({
      title: head,
      text: list || this.t('loads.noReviews'),
      ok: 'OK',
      cancel: this.t('common.cancel'),
    });
  }

  say(key: string): Promise<boolean> {
    return this.dialogs.confirm({
      title: this.t('loads.err.title'),
      text: this.t(key),
      ok: this.t('loads.ok'),
      cancel: this.t('common.cancel'),
    });
  }

  /** writes the load's trip once (or changes it with patch); the logbook keeps what the driver edits */
  private async tripSync(l: Load, patch?: Record<string, unknown>): Promise<void> {
    const id = tripIdOf(l),
      cur = this.docs
        .list('fahrtenbuch')
        .rows()
        ?.find((r) => r.id === id)?.data as Record<string, unknown> | undefined;
    if (cur && !patch) return;
    const base = cur ?? tripOfLoad(l, this.t('loads.order'));
    await this.docs
      .put('fahrtenbuch', id, { ...base, ...patch })
      .catch(() => undefined); /* the trip can be added by hand */
  }

  private confirm(title: string, text: string, ok: string): Promise<boolean> {
    return this.dialogs.confirm({ title, text, ok: this.t(ok), cancel: this.t('common.cancel') });
  }
  private danger(title: string, text: string, ok: string): Promise<boolean> {
    return this.dialogs.confirm({
      title,
      text,
      ok: this.t(ok),
      cancel: this.t('loads.backBtn'),
      danger: true,
    });
  }
}
