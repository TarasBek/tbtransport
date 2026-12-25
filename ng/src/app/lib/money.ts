/* 💶 Money as the app shows and reads it. Plain functions (no Angular). */

/** «84,50» or «84.50» → 84.5; empty or not a number → null */
export function parseNum(v: unknown): number | null {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isNaN(n) ? null : n;
}

/** 84.5 → «84,50 €» (two decimals, the user's way of writing numbers) */
export function formatEur(v: number, locale: string): string {
  return (
    new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
      v || 0,
    ) + ' €'
  );
}

/** 84.5 → «85 €» (whole euros, for sums) */
export function formatEur0(v: number, locale: string): string {
  return (
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(v || 0)) + ' €'
  );
}

/** a plain number with a fixed number of decimals: 1.616 → «1,616» */
export function formatNum(v: number, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v || 0);
}
