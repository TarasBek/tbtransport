/* Texts of the paid-stretch rows: price notes, detour lines and where to pay (plain functions with a translator). */
import { formatEur } from '../../../lib/money';
import { flag } from '../../../lib/planner/countries';
import { type Item, type Plan, isDet } from '../../../lib/planner/model';
import { fdur, type Fmt, itemName, n1, priceNote } from '../../../lib/planner/notes';
import { c5 } from '../../../lib/planner/gmaps';
import { coveredBy, dieselEur, netOf } from '../../../lib/planner/plan';
import { price, vigFull } from '../../../lib/planner/prices';
import { BUY, FF, KMPAY, SPBUY } from '../../../lib/planner/tariffs';
import { type BuyLink, type ItemView } from './item-row';

const TOLLGURU = 'https://tollguru.com/toll-calculator-europe';
const AUTOROUTES = 'https://www.autoroutes.fr';

function tollGuru(f: Fmt): BuyLink {
  return {
    before: f.t('pl.buy.tg'),
    url: TOLLGURU,
    text: 'TollGuru',
    after: f.t('pl.buy.tgAfter'),
  };
}
/** this stretch opened in ViaMichelin with start and end filled in */
function viaMichelin(f: Fmt, p: Plan, it: Item): BuyLink[] {
  const a = p.route.co[it.a],
    b = p.route.co[it.b];
  if (!a || !b) return [];
  return [
    {
      before: f.t('pl.buy.vm'),
      url: 'https://www.viamichelin.com/routes?departure=' + c5(a) + '&arrival=' + c5(b),
      text: 'ViaMichelin',
      after: f.t('pl.buy.vmAfter'),
    },
  ];
}

function kmBuy(f: Fmt, it: Item): BuyLink[] {
  if (it.cc === 'FR') {
    const ff = it.ff != null ? FF[it.ff] : null;
    return [
      { before: f.t('pl.buy.frGate'), url: AUTOROUTES, text: 'autoroutes.fr' },
      tollGuru(f),
      ...(ff && it.ff != null
        ? [
            {
              before: f.t('pl.buy.ff', { n: f.t('pl.ff.' + it.ff) }),
              url: ff.u[0],
              text: ff.u[1],
              after: f.t('pl.buy.ffAfter'),
              bad: true,
            },
          ]
        : []),
    ];
  }
  const bb = KMPAY[it.cc];
  const pay: BuyLink = bb
    ? { before: f.t('pl.buy.pay'), url: bb[0], text: bb[1].startsWith('pl.') ? f.t(bb[1]) : bb[1] }
    : { before: f.t('pl.buy.gate') };
  return [pay, tollGuru(f)];
}

export function buyLinks(f: Fmt, p: Plan, it: Item): BuyLink[] {
  if (it.kind === 'km') return [...kmBuy(f, it), ...viaMichelin(f, p, it)];
  const b = it.kind === 'vig' ? BUY[it.cc] : it.sp ? SPBUY[it.sp.id] : undefined;
  const own = b
    ? [
        {
          before: f.t(
            it.kind === 'vig'
              ? 'pl.buy.vig'
              : it.cc === 'AT'
                ? 'pl.buy.streckenmaut'
                : 'pl.buy.prices',
          ),
          url: b[0],
          text: b[1],
        },
      ]
    : [];
  return it.kind === 'sp' ? [...own, ...viaMichelin(f, p, it)] : own;
}

function detLine(f: Fmt, p: Plan, it: Item): ItemView['det'] {
  const d = p.det[it.id];
  if (!d) return null;
  if (!isDet(d)) return 'pending' in d ? { pending: true } : { err: d.err };
  const net = netOf(p, it, d),
    km = n1(f, Math.abs(d.dKm));
  const diesel = dieselEur(p, d.dKm, it.cc);
  const text = f.t(net >= 0 ? 'pl.det.save' : 'pl.det.dearer', {
    km: (d.dKm >= 0 ? '+' : '−') + km,
    min: (d.dMin >= 0 ? '+' : '') + fdur(f, d.dMin),
    diesel: (diesel >= 0 ? '+' : '−') + formatEur(Math.abs(diesel), f.locale),
    eur: formatEur(Math.abs(net), f.locale),
  });
  return { text, ok: !!p.avoid[it.id] };
}

export function itemView(f: Fmt, p: Plan, it: Item): ItemView {
  const km = n1(f, it.km);
  const cov = coveredBy(p, it),
    own = it.kind === 'vig' && !!p.cfg.own[it.cc];
  return {
    id: it.id,
    cc: it.cc,
    vig: it.kind === 'vig',
    own,
    title: flag(it.cc) + ' ' + itemName(f, it),
    sub: f.t('pl.onRoute', { km }) + ' · ' + priceNote(f, p, it),
    price: formatEur(own ? vigFull(p, it) : price(p, it), f.locale),
    struck: own,
    avoided: !!p.avoid[it.id],
    covered: cov ? itemName(f, cov) : '',
    det: detLine(f, p, it),
    buy: p.avoid[it.id] || cov ? [] : buyLinks(f, p, it),
  };
}
