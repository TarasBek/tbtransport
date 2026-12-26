/* Reads a <select>: what the choice is called and which options it has. */

export interface SelectItem {
  /** position in the <select> */
  index: number;
  label: string;
  /** the heading above it (the first option of an <optgroup>) */
  group: string;
  disabled: boolean;
}

const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

/** the aria-label, or the words of its <label> without the options inside it */
export function selectName(box: HTMLSelectElement): string {
  const own = box.getAttribute('aria-label');
  if (own) return clean(own);
  const parts = [...(box.labels?.[0]?.childNodes ?? [])].filter((n) => !n.contains(box));
  return clean(parts.map((n) => n.textContent).join(' '));
}

export function selectItems(box: HTMLSelectElement): SelectItem[] {
  let last = '';
  return [...box.options]
    .filter((o) => !o.hidden)
    .map((o) => {
      const parent = o.parentElement;
      const group = parent instanceof HTMLOptGroupElement ? parent.label : '';
      const first = group !== last;
      last = group;
      return {
        index: o.index,
        label: clean(o.textContent),
        group: first ? group : '',
        disabled: o.disabled,
      };
    });
}
