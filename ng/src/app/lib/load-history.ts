/* 🕓 What happened to a load and when – one line per event, for disputes about payment or delay. */
import { dmy } from './pdf';

export interface HistoryEvent {
  kind: string;
  at: string;
  me?: boolean;
  data?: {
    direct?: boolean;
    name?: string;
    role?: string;
    price?: number;
    old?: number;
    new?: number;
    no?: string;
    total?: number;
    due?: string;
    n?: number;
  };
}

const HIST: Record<string, string> = {
  posted: '📦',
  bid: '🙋',
  counter: '↔️',
  bid_no: '✕',
  price: '✏️',
  taken: '🤝',
  onway: '🚐',
  at_from: '🟢',
  loaded: '📦',
  at_to: '🟢',
  delivered: '✅',
  order_ok: '✍️',
  pod: '📷',
  invoice: '🧾',
  pay_sent: '💸',
  pay_sent_off: '↩️',
  paid: '💶',
  paid_off: '↩️',
  crew: '👤',
  cancelled: '⛔',
  declined: '✕',
  returned: '↩️',
  ecmr: '✍️',
};
const NO_PRICE = /^(onway|loaded|delivered|cancelled|declined|returned)$/;
const WITH_NAME = /^(bid|counter|bid_no|crew)$/;

/** [icon, translation key, what follows the words] – eur formats a price */
export function historyLine(x: HistoryEvent, eur: (n: number) => string): [string, string, string] {
  const d = x.data ?? {},
    icon = HIST[x.kind] ?? '•';
  let key = HIST[x.kind] ? 'hist.' + x.kind : 'hist.other';
  if (x.kind === 'posted' && d.direct) key = 'hist.postedDirect';
  if (x.kind === 'crew' && !d.name) key = 'hist.crewSelf';
  if (x.kind === 'ecmr') key = d.role === 'sender' ? 'hist.ecmrSender' : 'hist.ecmrReceiver';
  let tail = '';
  if (d.name && (x.kind === 'ecmr' || WITH_NAME.test(x.kind))) tail += ' · ' + d.name;
  if (d.price != null && !NO_PRICE.test(x.kind)) tail += ' · ' + eur(d.price);
  if (x.kind === 'price' && d.old != null) tail += ': ' + eur(d.old) + ' → ' + eur(d.new ?? 0);
  if (x.kind === 'invoice')
    tail +=
      ' ' +
      (d.no ?? '') +
      (d.total ? ' · ' + eur(d.total) : '') +
      (d.due ? ' · ' + dmy(d.due) : '');
  if (x.kind === 'pod' && (d.n ?? 0) > 1) tail += ' (' + d.n + ')';
  return [icon, key, tail];
}
