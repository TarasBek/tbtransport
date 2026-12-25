/* From / to / via: TomTom suggestions as you type, a postal code alone lists towns, 📍 my position. */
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
import { PlannerApi } from '../../../core/planner-api';
import { type Place } from '../../../lib/planner/model';
import { type PlaceHit } from '../../../lib/planner/places';
import { Suggest, type Suggestion } from '../../../shared/suggest/suggest';
import { errKey } from '../planner-errors';

const PAUSE_MS = 300;
const MIN_CHARS = 2;
let nextId = 0;

@Component({
  selector: 'tb-pl-place',
  imports: [Suggest],
  templateUrl: './place-field.html',
  styleUrl: '../planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaceField {
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly field = input.required<string>();
  readonly place = input<Place | null>(null);
  readonly picked = output<Place | null>();
  private readonly api = inject(PlannerApi);
  private readonly i18n = inject(I18n);
  protected readonly id = 'pp' + nextId++;
  protected readonly text = signal<string | null>(null);
  protected readonly hits = signal<PlaceHit[]>([]);
  protected readonly note = signal('');
  /** the «📍 my position» row (empty or just focused field) */
  protected readonly here = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  protected readonly shown = computed(() => this.text() ?? this.place()?.label ?? '');
  protected readonly items = computed<Suggestion[]>(() =>
    this.here()
      ? [{ title: this.i18n.t('pl.here') }]
      : this.hits().map((h) =>
          h.pz ? { title: h.place.label, sub: h.pz } : { title: h.place.label },
        ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected focused(): void {
    if (this.shown().trim().length < MIN_CHARS || this.place()) this.here.set(true);
  }
  protected blurred(): void {
    if (this.note() !== this.i18n.t('pl.hereBusy')) this.here.set(false);
    this.hits.set([]);
  }

  protected typed(v: string): void {
    this.text.set(v);
    if (this.place()) this.picked.emit(null);
    clearTimeout(this.timer);
    const q = v.trim(),
      mine = ++this.seq;
    this.hits.set([]);
    this.note.set('');
    this.here.set(q.length < MIN_CHARS);
    if (q.length < MIN_CHARS) return;
    this.timer = setTimeout(() => void this.search(q, mine), PAUSE_MS);
  }

  private async search(q: string, mine: number): Promise<void> {
    try {
      const r = await this.api.search(q);
      if (mine !== this.seq) return;
      this.hits.set(r === 'none' ? [] : r);
      this.note.set(r === 'none' ? this.i18n.t('pl.noPostal', { q }) : '');
    } catch (e) {
      if (mine === this.seq) this.note.set(this.i18n.t(errKey(e, 'pl.err.tt')));
    }
  }

  protected pick(i: number): void {
    if (this.here()) return void this.mine();
    const h = this.hits()[i];
    if (!h) return;
    this.hits.set([]);
    this.text.set(null);
    this.picked.emit(h.place);
  }

  private async mine(): Promise<void> {
    this.here.set(false);
    this.note.set(this.i18n.t('pl.hereBusy'));
    try {
      const p = await this.api.here();
      this.note.set('');
      this.text.set(null);
      this.picked.emit(p);
    } catch {
      this.note.set(this.i18n.t('pl.hereFail'));
    }
  }
}
