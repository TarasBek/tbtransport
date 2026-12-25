/* Texts of the result card: summary tiles and the map's tap tips (plain functions with a translator). */
import { formatEur } from '../../../lib/money';
import { flag } from '../../../lib/planner/countries';
import { type Plan } from '../../../lib/planner/model';
import { country, fdur, type Fmt, itemName, n1, priceNote } from '../../../lib/planner/notes';
import { coveredBy, detOf, ownDetour, type Totals } from '../../../lib/planner/plan';
import { price } from '../../../lib/planner/prices';
import { type Tile } from '../../../shared/stat-tiles/stat-tiles';
import { type MapTip } from './route-map';

const NOTE_MAX = 140;
const sign = (v: number) => (v > 0 ? '+' : '') + Math.round(v);

export function tiles(f: Fmt, p: Plan, t: Totals): Tile[] {
  const R = p.route;
  return [
    {
      value: f.t('pl.kmV', { km: Math.round(R.km + t.dKm) }),
      label: f.t('pl.tile.dist') + (t.dKm ? ' (' + sign(t.dKm) + ')' : ''),
    },
    {
      value: fdur(f, R.min + t.dMin),
      label:
        f.t('pl.tile.time') +
        (t.dMin ? ' (' + (t.dMin > 0 ? '+' : '') + fdur(f, t.dMin) + ')' : ''),
    },
    { value: formatEur(t.tot, f.locale), label: f.t('pl.tile.tolls') },
    { value: formatEur(t.fuel, f.locale), label: f.t('pl.tile.diesel') },
  ];
}

export function mapTips(f: Fmt, p: Plan): Record<string, MapTip> {
  const out: Record<string, MapTip> = {},
    R = p.route;
  for (const c of R.countries.length ? R.countries : [{ cc: '' }]) {
    const vg = R.items.some((it) => it.kind === 'vig' && it.cc === c.cc);
    out['free:' + c.cc] = {
      title: f.t('pl.tip.free'),
      lines: [
        (c.cc ? flag(c.cc) + ' ' + country(f, c.cc) + ': ' : '') + f.t('pl.tip.freeRoad'),
        ...(vg ? [f.t('pl.tip.vigBlue')] : []),
      ],
    };
  }
  for (const it of R.items) {
    const off = !!detOf(p, it) || !!coveredBy(p, it),
      pr = price(p, it);
    const extra =
      it.kind === 'km'
        ? ' · ' + priceNote(f, p, it).slice(0, NOTE_MAX)
        : it.kind === 'sp' && it.sp?.note
          ? ' · ' + f.t('pl.spn.' + it.sp.id)
          : '';
    out[it.id] = {
      title:
        formatEur(off ? 0 : pr, f.locale) +
        (off ? ' ' + f.t('pl.tip.was', { eur: formatEur(pr, f.locale) }) : ''),
      lines: [itemName(f, it), f.t('pl.kmV', { km: n1(f, it.km) }) + extra],
    };
    const d = ownDetour(p, it);
    if (d)
      out['det:' + it.id] = {
        title: f.t('pl.tip.det'),
        lines: [
          f.t('pl.tip.instead', { n: itemName(f, it) }),
          f.t('pl.tip.saves', { eur: formatEur(pr, f.locale), km: sign(d.dKm), min: sign(d.dMin) }),
        ],
      };
  }
  return out;
}
