/* 🧾 Invoice money for a carrier: which VAT applies, the sums, the next number. Plain functions (no UI), tested in ng/src/app/lib/invoice.spec.ts. */

export const EU =
  'AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' ');
/** standard VAT rate of each EU country, % */
export const VAT_STD: Record<string, number> = {
  AT: 20,
  DE: 19,
  PL: 23,
  CZ: 21,
  SK: 23,
  HU: 27,
  SI: 22,
  HR: 25,
  IT: 22,
  FR: 20,
  NL: 21,
  BE: 21,
  LU: 17,
  ES: 21,
  PT: 23,
  RO: 21,
  BG: 20,
  LT: 21,
  LV: 21,
  EE: 24,
  FI: 25.5,
  SE: 25,
  DK: 25,
  IE: 23,
  EL: 24,
  CY: 19,
  MT: 18,
};

/** why this rate: small business, reverse charge, client outside the EU, or the seller's standard rate */
export type VatKind = 'small' | 'reverse' | 'nonEu' | 'std';
export interface VatRule {
  rate: number;
  kind: VatKind;
  note: string;
}
/**
 * seller country, buyer country, whether the buyer has a VAT number, small business (Kleinunternehmer):
 * small business → no VAT; another EU country with VAT number → reverse charge; outside the EU → not taxable here; otherwise the seller's rate.
 */
export function vatRule(
  seller: string,
  buyer: string,
  buyerHasVat: boolean,
  small: boolean,
): VatRule {
  if (small)
    return {
      rate: 0,
      kind: 'small',
      note:
        seller === 'AT'
          ? 'Umsatzsteuerbefreit – Kleinunternehmer gem. § 6 Abs. 1 Z 27 UStG. / VAT exempt (small business).'
          : 'Umsatzsteuerbefreit (Kleinunternehmer). / VAT exempt (small business).',
    };
  if (buyer && buyer !== seller && EU.includes(buyer) && buyerHasVat)
    return {
      rate: 0,
      kind: 'reverse',
      note: 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge). / Reverse charge: VAT to be accounted for by the recipient.',
    };
  if (buyer && buyer !== seller && !EU.includes(buyer))
    return {
      rate: 0,
      kind: 'nonEu',
      note: 'Nicht im Inland steuerbar. / Not subject to VAT in ' + seller + '.',
    };
  return { rate: VAT_STD[seller] ?? 20, kind: 'std', note: '' };
}

const cents = (n: number) => Math.round(n * 100) / 100;
/** net + VAT = total, each to the cent */
export function totals(net: number, rate: number): { net: number; vat: number; total: number } {
  const vat = Math.round(net * rate) / 100;
  return { net, vat, total: cents(net + vat) };
}

/** invoice numbers count per year: 2026-001, 2026-002 …; a new year starts at 001 again */
export function nextNo(
  counter: { y?: string; n?: number } | null,
  today: string,
): { no: string; y: string; n: number } {
  const y = today.slice(0, 4),
    n = counter && counter.y === y ? (counter.n || 0) + 1 : 1;
  return { no: y + '-' + String(n).padStart(3, '0'), y, n };
}
