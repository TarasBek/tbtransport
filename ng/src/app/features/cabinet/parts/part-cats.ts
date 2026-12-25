/* Categories of car parts: [code, icon]; names are translations (parts.cat.<code>). Codes are stored as they are. */
export const PART_CATS = [
  ['brakes', '🛑'],
  ['oil', '🛢'],
  ['filter', '🧽'],
  ['tyres', '🛞'],
  ['wipers', '🌧'],
  ['light', '💡'],
  ['battery', '🔋'],
  ['belt', '⚙️'],
  ['susp', '🔩'],
  ['fluid', '🧪'],
  ['other', '📦'],
] as const;
export const partIcon = (c?: string): string => PART_CATS.find((x) => x[0] === c)?.[1] ?? '📦';

/** every word typed is somewhere in the part's texts */
export function matches(
  p: { name?: string; model?: string; oe?: string; spec?: string; shop?: string; note?: string },
  q: string,
  catName: string,
): boolean {
  const text = [p.name, p.model, p.oe, p.spec, p.shop, p.note, catName].join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => text.includes(w));
}
