/* An address of a load: suggestions as you type; an address the search does not know is kept as typed, and its
   town is looked up for the kilometres (or asked for). */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { LoadPlaces } from '../../../core/load-places';
import { type LoadPlace } from '../../../lib/load-place';
import { Suggest, type Suggestion } from '../../../shared/suggest/suggest';
import { TPipe } from '../../../shared/pipes/t.pipe';

const PAUSE_MS = 350;
const MIN_CHARS = 3;
let nextId = 0;

@Component({
  selector: 'tb-place-input',
  imports: [Suggest, TPipe],
  templateUrl: './place-input.html',
  styleUrl: './form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaceInput {
  readonly label = input.required<string>();
  readonly field = input.required<string>();
  readonly place = input<LoadPlace | null>(null);
  readonly picked = output<LoadPlace | null>();
  private readonly places = inject(LoadPlaces);
  private readonly i18n = inject(I18n);
  protected readonly id = 'pl' + nextId++;
  protected readonly text = signal('');
  protected readonly hits = signal<LoadPlace[]>([]);
  protected readonly note = signal('');
  /** the typed address was not found: which town is it? */
  protected readonly askTown = signal(false);
  protected readonly townHits = signal<LoadPlace[]>([]);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  protected readonly items = computed<Suggestion[]>(() => [
    ...this.hits().map((h) => ({ title: h.addr, sub: h.label })),
    ...(this.text().trim().length >= MIN_CHARS && !this.note() && !this.place()
      ? [{ title: '＋ ' + this.i18n.t(this.hits().length ? 'form.addTyped' : 'form.notFoundAdd') }]
      : []),
  ]);
  protected readonly townItems = computed<Suggestion[]>(() =>
    this.townHits().map((h) => ({ title: h.label, sub: h.addr })),
  );
  protected readonly shown = computed(
    () => this.text() || this.place()?.addr || this.place()?.label || '',
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected typed(v: string): void {
    this.text.set(v);
    this.askTown.set(false);
    if (this.place()) this.picked.emit(null);
    this.later(v, (r) => this.hits.set(r));
  }

  protected pick(i: number): void {
    const h = this.hits()[i];
    this.hits.set([]);
    if (h) {
      this.text.set(h.addr);
      return this.picked.emit(h);
    }
    void this.asTyped();
  }

  /** kept as typed; the kilometres count from its town */
  private async asTyped(): Promise<void> {
    const t = this.text().trim();
    this.note.set('⏳');
    const r = await this.places.town(t).catch(() => []);
    this.note.set('');
    if (r[0]) return this.picked.emit({ label: r[0].label, p: r[0].p, addr: t, manual: true });
    this.askTown.set(true);
  }

  protected townTyped(v: string): void {
    this.later(v, (r) => this.townHits.set(r));
  }
  protected townPick(i: number): void {
    const h = this.townHits()[i];
    if (!h) return;
    this.townHits.set([]);
    this.askTown.set(false);
    this.picked.emit({ label: h.label, p: h.p, addr: this.text().trim(), manual: true });
  }

  private later(v: string, put: (r: LoadPlace[]) => void): void {
    clearTimeout(this.timer);
    const q = v.trim(),
      mine = ++this.seq;
    if (q.length < MIN_CHARS) return put([]);
    this.timer = setTimeout(async () => {
      const r = await this.places.search(q).catch(() => []);
      if (mine === this.seq) put(r);
    }, PAUSE_MS);
  }
}
