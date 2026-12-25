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

const MAX_STARS = 5;
const GOOD_STARS = 4;

@Injectable()
export class LoadFlows {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocsStore);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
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

  /** → true when the load is now the driver's (a personal offer), false when only offered */
  async take(l: Load): Promise<boolean | null> {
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
    return to;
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
