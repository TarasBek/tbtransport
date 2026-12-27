/* 💬 The card «Text from a dispatcher» in the planner: paste → fits or not, times, money, the answer to copy. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { Toasts } from '../../../core/toasts';
import { dayTime } from '../../../lib/dates';
import { type Offer } from '../../../lib/quote/offer';
import { type Piece } from '../../../lib/quote/cargo';
import { REPLY_LANGS, type ReplyLang } from '../../../lib/quote/reply';
import { Links } from '../../../platform/links';
import { Button } from '../../../shared/button/button';
import { Chips } from '../../../shared/chips/chips';
import { Fold } from '../../../shared/fold/fold';
import { Eur0Pipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlaceField } from '../form/place-field';
import { PlannerState } from '../planner-state';
import { QuoteState } from './quote-state';

const HOUR = 60;
const NO_PIECE: Piece = { n: 1, l: 0, w: 0, h: 0 };

@Component({
  selector: 'tb-pl-quote',
  imports: [Button, Chips, Fold, Eur0Pipe, TPipe, PlaceField],
  providers: [QuoteState],
  templateUrl: './quote-card.html',
  styleUrls: ['../planner.css', './quote-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuoteCard {
  private readonly i18n = inject(I18n);
  private readonly links = inject(Links);
  private readonly toasts = inject(Toasts);
  private readonly planner = inject(PlannerState);
  protected readonly q = inject(QuoteState);
  protected readonly open = signal(false);
  protected readonly text = signal('');
  /** the route goes to the planner's own form (exact tolls, detours) */
  readonly planned = output<void>();
  protected readonly whens = ['load', 'unload'] as const;
  protected readonly sides = ['l', 'w', 'h'] as const;
  protected readonly langs = REPLY_LANGS.map((v) => ({ value: v, label: v.toUpperCase() }));
  protected readonly piece = computed(() => this.q.offer()?.pieces[0] ?? NO_PIECE);
  protected readonly ask = computed(() =>
    this.q
      .missing()
      .map((m) => this.i18n.t('pl.q.miss.' + m))
      .join(', '),
  );

  protected hm(min: number): string {
    return this.i18n.t('pl.q.hm', { h: Math.floor(min / HOUR), m: min % HOUR });
  }
  protected when(d: Date | null): string {
    return d ? dayTime(d, this.i18n.locale) : '';
  }
  protected setPiece(k: keyof Piece, v: string): void {
    const p = { ...this.piece(), [k]: Math.round(Number(v)) || (k === 'n' ? 1 : 0) };
    const rest = this.q.offer()?.pieces.slice(1) ?? [];
    this.q.patch({ pieces: p.l && p.w ? [p, ...rest] : rest, pallets: 0 });
  }
  protected setWhen(which: 'load' | 'unload', k: 'day' | 'time', v: string): void {
    const o = this.q.offer();
    if (o) this.q.patch({ [which]: { ...o[which], [k]: v } } as Partial<Offer>);
  }
  protected setLang(v: string): void {
    this.q.lang.set(v as ReplyLang);
  }
  protected num(v: string): number {
    return Number(v.replace(',', '.')) || 0;
  }

  protected async copy(): Promise<void> {
    const ok = await this.links.copy(this.q.reply());
    this.toasts.show(ok ? 'pl.q.copied' : 'pl.q.copyFail');
  }
  protected async plan(): Promise<void> {
    this.planner.setPlace('from', this.q.from());
    this.planner.setPlace('to', this.q.to());
    this.planner.setPlace('via', null);
    await this.planner.calc();
    if (this.planner.route()) this.planned.emit();
  }
}
