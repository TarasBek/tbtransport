/* The grey line under the amount: what the VAT does with this expense. */
import { parseNum } from '../../../lib/money';
import { type Draft } from '../expense.model';

export type VatLine =
  | { kind: 'none' }
  | { kind: 'noVat'; sum: number }
  | { kind: 'back'; net: number; vat: number }
  | { kind: 'noBack'; vat: number; sum: number };

export function vatLine(d: Pick<Draft, 'amount' | 'vat' | 'vr'>): VatLine {
  const a = parseNum(d.amount),
    rate = parseNum(d.vat) ?? 0;
  if (!a) return { kind: 'none' };
  if (rate <= 0) return { kind: 'noVat', sum: a };
  const net = a / (1 + rate / 100);
  return d.vr ? { kind: 'back', net, vat: a - net } : { kind: 'noBack', vat: a - net, sum: a };
}
