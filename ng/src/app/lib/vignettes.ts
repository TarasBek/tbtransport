/* 🛣 Vignettes that are valid now, from the expenses (each vignette is an expense with country, type and dates). */
export interface ValidVignette {
  cc: string;
  type: string;
  to: string;
  daysLeft: number;
}

const MS_DAY = 86_400_000;

export function validVignettes(
  rows: readonly { vigC?: unknown; vigT?: unknown; vigFrom?: unknown; vigTo?: unknown }[],
  today: string,
): ValidVignette[] {
  const t = new Date(today + 'T12:00:00').getTime();
  const best = new Map<string, ValidVignette>();
  for (const r of rows) {
    const cc = String(r.vigC ?? ''),
      to = String(r.vigTo ?? ''),
      from = String(r.vigFrom ?? '');
    if (!cc || !to || to < today || (from && from > today)) continue;
    const v = {
      cc,
      type: String(r.vigT ?? ''),
      to,
      daysLeft: Math.round((new Date(to + 'T12:00:00').getTime() - t) / MS_DAY),
    };
    const had = best.get(cc);
    if (!had || had.to < to) best.set(cc, v);
  }
  return [...best.values()].sort((a, b) => a.to.localeCompare(b.to));
}
