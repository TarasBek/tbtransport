/* The dispatcher's questions: choose a driver, refuse or counter an offer, own drivers, tracking link for the
   client, «I paid», cancel. Each asks, calls the store and says whether the page should reload. */
import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../../../core/config';
import { I18n } from '../../../core/i18n';
import { LogistStore } from '../../../core/logist-store';
import { LoadsStore } from '../../../core/loads-store';
import { type Bid, type Load } from '../../../lib/loads.model';
import { formatEur0, parseNum } from '../../../lib/money';
import { Links } from '../../../platform/links';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { LoadFlows } from '../load-flows';

const PUBLIC_SITE = 'https://tbtransport.online';

@Injectable()
export class LgFlows {
  private readonly lg = inject(LogistStore);
  private readonly loads = inject(LoadsStore);
  private readonly flows = inject(LoadFlows);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly cfg = inject(APP_CONFIG);
  private readonly i18n = inject(I18n);
  private readonly t = (k: string, p?: Record<string, string | number>): string =>
    this.i18n.t(k, p);
  private readonly eur = (n: unknown): string => formatEur0(Number(n) || 0, this.i18n.locale);

  async accept(l: Load, b: Bid): Promise<boolean> {
    const ok = await this.dialogs.confirm({
      title: this.t('lg.pickTitle', { name: b.name || '' }),
      text:
        this.eur(b.price) +
        ' · ' +
        l.from_label +
        ' → ' +
        l.to_label +
        ((l.bids?.length ?? 0) > 1 ? '\n\n' + this.t('lg.othersClose') : ''),
      ok: this.t('lg.pick'),
      cancel: this.t('common.cancel'),
    });
    return ok && this.flows.act(() => this.lg.accept(l.id, b.driver, b.price), 'lg.picked');
  }

  async refuse(l: Load, b: Bid): Promise<boolean> {
    const ok = await this.dialogs.confirm({
      title: this.t('lg.refuseTitle', { p: this.eur(b.price) }),
      text: (b.name ? b.name + '\n' : '') + this.t('lg.refuseText'),
      ok: this.t('lg.refuse'),
      cancel: this.t('common.cancel'),
      danger: true,
    });
    return ok && this.flows.act(() => this.lg.refuse(l.id, b.driver, b.price), 'lg.refused');
  }

  async counter(l: Load, b: Bid): Promise<boolean> {
    const t = await this.dialogs.prompt({
      title: '↔️ ' + this.t('lg.counterTitle', { name: b.name || '' }),
      text: this.t('lg.counterText', { p: this.eur(b.price) }),
      value: b.counter ? String(Number(b.counter)) : '',
      placeholder: '800',
      ok: this.t('loads.bid.ok'),
      cancel: this.t('common.cancel'),
    });
    if (t === null) return false;
    const n = parseNum(t);
    if (!n) return this.flows.say('loads.bid.bad').then(() => false);
    return this.flows.act(() => this.lg.counter(l.id, b.driver, n), 'loads.bid.sent');
  }

  async partner(driver: string, on: boolean): Promise<boolean> {
    if (!on) {
      const ok = await this.dialogs.confirm({
        title: this.t('lg.unstarTitle'),
        ok: this.t('lg.unstarOk'),
        cancel: this.t('common.cancel'),
        danger: true,
      });
      if (!ok) return false;
    }
    return this.flows.act(() => this.lg.partner(driver, on), on ? 'lg.starred' : undefined);
  }

  /** the client sees the vehicle on a map and the arrival time – no phone numbers, no exact addresses */
  async share(l: Load): Promise<void> {
    const token = await this.lg.share(l.id).catch(() => null);
    if (!token) return void (await this.flows.say('loads.err.net'));
    const base = this.cfg.linkBaseUrl
      ? this.cfg.linkBaseUrl.replace(/\/$/, '') + '/app/'
      : (this.cfg.publicBaseUrl || PUBLIC_SITE).replace(/\/$/, '') + '/';
    const url = base + 'track.html?t=' + token,
      text = 'Sendungsverfolgung / Shipment tracking (' + l.from_label + ' → ' + l.to_label + '):';
    if (
      !(await this.links
        .share('Tracking ' + l.from_label + ' → ' + l.to_label, text, url)
        .catch(() => true))
    )
      await this.links.copy(text + ' ' + url); /* no share sheet: the link is copied */
  }

  paySent(id: string, on: boolean): Promise<boolean> {
    return this.flows.act(() => this.lg.paySent(id, on), on ? 'lg.markedPaid' : 'lg.unmarked');
  }

  async cancel(l: Load): Promise<boolean> {
    const ok = await this.dialogs.confirm({
      title: this.t('lg.cancelTitle'),
      text: ['taken', 'onway', 'loaded'].includes(l.status) ? this.t('lg.cancelText') : '',
      ok: this.t('lg.cancelOk'),
      cancel: this.t('loads.backBtn'),
      danger: true,
    });
    return ok && this.flows.act(() => this.loads.cancel(l.id));
  }
}
