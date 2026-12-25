/* «≈ 420 € net – how was it counted?»: price minus diesel (own consumption) and tolls (average per km). */
import { Injectable, inject } from '@angular/core';
import { I18n } from '../../core/i18n';
import { type DriverCosts } from '../../lib/loads';
import { type Load } from '../../lib/loads.model';
import { formatEur, formatNum } from '../../lib/money';
import { netOfTrip } from '../../lib/trip';
import { Dialogs } from '../../shared/dialog/dialogs';

const PCT = 100;

@Injectable()
export class NetInfo {
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);

  async show(l: Load, emptyKm: number | null, c: DriverCosts): Promise<void> {
    const x = netOfTrip(
      Number(l.price),
      l.km,
      emptyKm,
      { diesel: (c.cons / PCT) * c.lp, toll: c.tollKm },
      null,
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
      '− ' +
        t('loads.netToll') +
        ': ' +
        eur(x.toll) +
        ' (' +
        formatNum(c.tollKm, 2, loc) +
        ' €/km)',
      '',
      t(c.own ? 'loads.netOwn' : 'loads.netAvg'),
    ].join('\n');
    await this.dialogs.confirm({
      title: '≈ ' + eur(x.net) + ' ' + t('loads.netShort'),
      text,
      ok: t('loads.ok'),
      cancel: t('common.cancel'),
    });
  }
}
