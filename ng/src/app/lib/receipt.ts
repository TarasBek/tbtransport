/* Reads a fuel / toll / hotel receipt from its recognised text (ML Kit lines with their place on the photo).
   Finds: total (brutto), date, litres, VAT %, vendor, category and how it was paid. Everything it is not sure about
   stays empty – the person checks the form before saving. The parts are in `receipt/`. */
import { findCurrency, findDate, findLiters, findPay, findVat } from './receipt/fields';
import { comma, fixDigits, rowsOf, type OcrLine } from './receipt/text';
import { allAmounts, findTotal } from './receipt/total';
import { findVendor } from './receipt/vendor';

export { isSideways, type OcrLine } from './receipt/text';

/** what the expense form gets; every field is optional – unsure means empty */
export interface Receipt {
  amount?: string;
  date?: string;
  liters?: string;
  vat?: string;
  vendor?: string;
  cat?: string;
  pay?: string;
  cur?: string;
}

export function parseReceipt(
  text: string | null | undefined,
  lines: OcrLine[] | null | undefined,
  today?: string,
): Receipt {
  const rows = (lines?.length ? rowsOf(lines) : String(text ?? '').split(/\n+/)).map(fixDigits);
  const all = rows.join('\n');
  const total = findTotal(rows, all);
  const liters = findLiters(all, total);
  const parts: Receipt = {
    amount: total === undefined ? undefined : comma(total),
    date: findDate(rows, today),
    liters,
    vat: findVat(rows, allAmounts(rows), total),
    ...findVendor(rows, all, !!liters),
    cur: findCurrency(all),
    pay: findPay(all),
  };
  /* only what was found (the form keeps its own value for the rest) */
  return Object.fromEntries(Object.entries(parts).filter(([, v]) => v !== undefined)) as Receipt;
}
