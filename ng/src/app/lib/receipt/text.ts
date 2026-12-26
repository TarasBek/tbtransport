/* The recognised text of a receipt: rows as printed on the paper, amounts of money, whole-word search. */

/** one recognised line of text and where it is on the photo (ML Kit) */
export interface OcrLine {
  t: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

/** whole words in any Latin alphabet (the plain \b breaks on «zł», «Kč», «úhradě») */
export const words = (list: string, flags = 'iu'): RegExp =>
  new RegExp('(?<![\\p{L}\\d])(?:' + list + ')(?![\\p{L}\\d])', flags);

/** the photo lies on its side: most longer lines are taller than wide */
export function isSideways(lines: OcrLine[]): boolean {
  const long = lines.filter((l) => l.t?.length > 4 && l.w && l.h);
  return long.length > 2 && long.filter((l) => (l.h ?? 0) > (l.w ?? 0)).length > long.length / 2;
}

interface Part {
  t: string;
  x: number;
  y: number;
  h: number;
}

/* rows: lines whose vertical middles are close are one row on the paper
   (ML Kit often splits «SUMME ..... 54,30» into two lines); the nearest row wins, not the first one */
export function rowsOf(lines: OcrLine[]): string[] {
  const parts: Part[] = lines
    .filter((l) => l?.t)
    .map((l) => ({ t: l.t, y: (l.y ?? 0) + (l.h ?? 0) / 2, h: l.h || 20, x: l.x ?? 0 }))
    .sort((a, b) => a.y - b.y);
  const rows: Part[][] = [];
  for (const p of parts) {
    let best: Part[] | null = null;
    let gap = Infinity;
    for (const row of rows) {
      const last = row[row.length - 1];
      const d = Math.abs(last.y - p.y);
      if (d < Math.min(gap, ((last.h + p.h) / 2) * 0.55)) [best, gap] = [row, d];
    }
    if (best) best.push(p);
    else rows.push([p]);
  }
  return rows.map((r) =>
    [...r]
      .sort((a, b) => a.x - b.x)
      .map((p) => p.t)
      .join(' '),
  );
}

/* letters the camera sees instead of digits, only inside something that looks like an amount: «86,7B», «O,5O» */
const LOOKALIKE: Record<string, string> = { O: '0', o: '0', I: '1', l: '1', S: '5', B: '8' };
export const fixDigits = (s: string): string =>
  s.replace(/(?<![\p{L}\d.,])[\dOoIlSB]{1,5}[.,][\dOoIlSB]{2}(?![\p{L}\d.,])/gu, (m) =>
    (m.match(/\d/g) ?? []).length < 2 ? m : m.replace(/[OoIlSB]/g, (c) => LOOKALIKE[c]),
  );

/* 1.234,56 · 1 234,56 · 1234.56 · 54,30 · «54, 30»; not dates, percents, litres or 1,659 (price per litre) */
const MONEY =
  /(?<![\d.,])(?:(\d{1,3}(?:[ .,']\d{3})+)|(\d+))(?:[.,]| ,|, )(\d{2})(?![\d%])(?![.,/-]\d)(?!\s*(?:%|l\b|lt\b|ltr|liter|litr|uhr|km\b|kg\b))/gi;

/** the amounts of one row; «3 186,78» can be 3186,78 or «3» and 186,78 – both are given */
export function money(row: string): number[] {
  const found: number[] = [];
  for (const m of row.matchAll(MONEY)) {
    const whole = m[1] ?? m[2];
    found.push(parseFloat(whole.replace(/\D/g, '') + '.' + m[3]));
    if (whole.includes(' ')) found.push(parseFloat(whole.split(' ').slice(-1)[0] + '.' + m[3]));
  }
  return found;
}

/** «86.78» → «86,78», as the form writes it */
export const comma = (v: number): string => v.toFixed(2).replace('.', ',');
