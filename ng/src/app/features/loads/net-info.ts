/* «≈ 420 € net – how was it counted?»: price minus diesel (own consumption) and tolls (average per km). */
import { Injectable, inject } from '@angular/core';
import { I18n } from '../../core/i18n';
import { type DriverCosts } from '../../lib/loads';
import { type Load } from '../../lib/loads.model';
import { formatEur, formatNum } from '../../lib/money';
import { netOfTrip, type TollInfo } from '../../lib/trip';
import { Dialogs } from '../../shared/dialog/dialogs';

const PCT = 100;

@Injectable()
export class NetInfo {
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);

  async show(
    l: Load,
    emptyKm: number | null,
    c: DriverCosts,
    tolls: TollInfo | null,
  ): Promise<void> {
    const x = netOfTrip(
      Number(l.price),
      l.km,
      emptyKm,
      { diesel: (c.cons / PCT) * c.lp, toll: c.tollKm },
      tolls,
    );
    if (!x || !l.km) return;
    const t = (k: string, p?: Record<string, string | number>): string => this.i18n.t(k, p),
      eur = (n: number): string => formatEur(n, this.i18n.locale),
      loc = this.i18n.locale;
    const text = [
      t('loads.netPrice') + ': ' + eur(x.p),
      '− ' +
        t('loads.netDiesel') +
        ': ' +
        eur(x.fuel) +
        ' (' +
        (l.km + x.dk) +
        ' km' +
        (x.dk ? ', ' + t('loads.netEmpty', { n: x.dk }) : '') +
        ' · ' +
        formatNum(c.cons, 1, loc) +
        ' l/100 km · ' +
        formatNum(c.lp, 2, loc) +
        ' €/l)',
      '− ' + t('loads.netToll') + ': ' + eur(x.toll) + ' (' + this.tollWhy(tolls, c.tollKm) + ')',
      ...(tolls?.vig?.length ? [t('loads.netVig', { list: tolls.vig.join(', ') })] : []),
      '',
      t(c.own ? 'loads.netOwn' : 'loads.netAvg') + (tolls ? ' ' + t('loads.netRoute') : ''),
    ].join('\n');
    await this.dialogs.confirm({
      title: '≈ ' + eur(x.net) + ' ' + t('loads.netShort'),
      text,
      ok: t('loads.ok'),
      cancel: t('common.cancel'),
    });
  }

  /** «FR 120 km, IT 40 km», «no toll roads», or the average while the route is being counted */
  private tollWhy(t: TollInfo | null, perKm: number): string {
    if (!t)
      return formatNum(perKm, 2, this.i18n.locale) + ' €/km · ' + this.i18n.t('loads.netCounting');
    const by = Object.entries(t.by ?? {});
    return by.length
      ? by.map(([c, k]) => c + ' ' + k + ' km').join(', ')
      : this.i18n.t('loads.netNoTolls');
  }
}
