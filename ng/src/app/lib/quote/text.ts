/* The message while it is being read: what was understood is blanked out (same length, so positions stay), and the next
   rule cannot take it for something else – «1100 kg» is no postal code. */
export class Text {
  private s: string;
  constructor(raw: string) {
    this.s = raw
      .replace(/[\t\u00a0]/g, ' ')
      .replace(/→|->|=>|>>|➡️?/g, (m) => ' - '.slice(0, m.length + 1))
      .replace(/\+\d[\d ()/-]{7,}\d/g, (m) => ' '.repeat(m.length)); /* phone numbers */
  }

  all(re: RegExp): RegExpExecArray[] {
    return [...this.s.matchAll(re)];
  }
  has(re: RegExp): boolean {
    return re.test(this.s);
  }
  /** the text just before a position */
  before(at: number, n: number): string {
    return this.s.slice(Math.max(0, at - n), at);
  }
  /** number of the line a position is on */
  line(at: number): number {
    return this.s.slice(0, at).split('\n').length;
  }
  /** all matches that pass the check, blanked out */
  take(re: RegExp, ok: (m: RegExpExecArray) => boolean = () => true): RegExpExecArray[] {
    const hits = this.all(re).filter(ok);
    for (const m of hits)
      this.s =
        this.s.slice(0, m.index) +
        m[0].replace(/[^\n]/g, ' ') +
        this.s.slice(m.index + m[0].length);
    return hits;
  }
}
