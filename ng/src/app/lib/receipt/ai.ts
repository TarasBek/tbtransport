/* 🤖 The answer of the AI (supabase/functions/read-receipt) → the fields of the form, and whether its numbers add up. */
import { type Receipt } from '../receipt';
import { comma } from './text';

/** 0, «» and -1 mean «not on the receipt» */
export interface AiReceipt {
  total: number;
  date: string;
  currency: string;
  vendor: string;
  liters: number;
  price_per_liter: number;
  vat_rate: number;
  net: number;
  vat: number;
  category: string;
  payment: string;
}
const PAY: Record<string, string> = { card: 'Karte', cash: 'Bar', uta: 'UTA' };
const DAY = /^20\d{2}-\d{2}-\d{2}$/;
const MAX_NAME = 40;
/** rounding of the price of a litre and of cents */
const SLACK = 0.03;

export function fromAi(a: AiReceipt, today: string): Receipt {
  const day = DAY.test(a.date) && a.date <= today ? a.date : undefined;
  const all: Receipt = {
    amount: a.total > 0 ? comma(a.total) : undefined,
    date: day,
    liters: a.liters > 0 ? comma(a.liters) : undefined,
    vat: a.vat_rate >= 0 ? String(a.vat_rate).replace('.', ',') : undefined,
    vendor: a.vendor.trim().slice(0, MAX_NAME) || undefined,
    cat: a.category,
    pay: PAY[a.payment],
    cur: /^(EUR)?$/i.test(a.currency.trim()) ? undefined : a.currency.trim().toUpperCase(),
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as Receipt;
}

/** litres × price and net + VAT are both printed and neither gives the total: a digit was misread */
export function isDoubtful(a: AiReceipt): boolean {
  const sums = [a.liters * a.price_per_liter, a.net > 0 && a.vat > 0 ? a.net + a.vat : 0].filter(
    (s) => s > 0,
  );
  return a.total > 0 && sums.length > 0 && !sums.some((s) => Math.abs(s - a.total) <= SLACK);
}
