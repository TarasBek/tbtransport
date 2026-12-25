/* 🧩 Showcase: every shared component on one page (#/showcase), in the current theme and language.
   Open it after changing a component or a colour to see all of them at once. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18n, LANGS, type Lang } from '../../core/i18n';
import { Theme, type ThemePref } from '../../core/theme';
import { Toasts } from '../../core/toasts';
import { BarChart } from '../../shared/bar-chart/bar-chart';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Chips, type Chip } from '../../shared/chips/chips';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Empty } from '../../shared/empty/empty';
import { Field } from '../../shared/field/field';
import { Icon } from '../../shared/icon/icon';
import { ListRow } from '../../shared/list-row/list-row';
import { PageHeader } from '../../shared/page-header/page-header';
import { EurPipe } from '../../shared/pipes/money.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { StatTiles } from '../../shared/stat-tiles/stat-tiles';

const SAMPLE = { fuel: 84.5, parking: 12, food: 18.9 };

@Component({
  selector: 'tb-showcase-page',
  templateUrl: './showcase.page.html',
  styleUrl: './showcase.page.css',
  imports: [
    PageHeader,
    Card,
    Button,
    Field,
    Chips,
    ListRow,
    StatTiles,
    BarChart,
    Empty,
    Icon,
    TPipe,
    EurPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowcasePage {
  private readonly i18n = inject(I18n);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  protected readonly theme = inject(Theme);
  protected readonly sample = SAMPLE;
  protected readonly icons = ['truck', 'trips', 'receipt', 'map', 'box', 'user', 'grid'] as const;

  protected readonly themes = computed<Chip[]>(() =>
    (['auto', 'dark', 'light'] as const).map((v) => ({
      value: v,
      label: this.i18n.t('theme.' + v),
    })),
  );
  protected readonly cats = computed<Chip[]>(() =>
    ['Diesel', 'Parken', 'Spesen/Essen'].map((v) => ({ value: v, label: this.i18n.t('cat.' + v) })),
  );
  protected readonly langs: Chip[] = LANGS.map(([value, label]) => ({ value, label }));
  protected readonly lang = this.i18n.lang;
  protected readonly cat = signal('Diesel');
  protected readonly tiles = [
    { value: '115 €', label: 'Brutto' },
    { value: '98 €', label: 'Netto' },
    { value: '18 €', label: 'Vorsteuer' },
  ];
  protected readonly bars = computed(() => [
    { label: this.i18n.t('cat.Diesel'), value: SAMPLE.fuel, text: '85 €' },
    { label: this.i18n.t('cat.Spesen/Essen'), value: SAMPLE.food, text: '19 €' },
    { label: this.i18n.t('cat.Parken'), value: SAMPLE.parking, text: '12 €' },
  ]);

  protected setTheme(v: string): void {
    this.theme.set(v as ThemePref);
  }

  protected setLang(v: string): void {
    this.i18n.setLang(v as Lang);
  }

  protected async dialog(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    await this.dialogs.confirm({
      icon: '🗑',
      title: t('expenses.del.title'),
      note: t('expenses.del.note'),
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      danger: true,
    });
  }

  protected toast(): void {
    this.toasts.show('expenses.msg.saved');
  }
}
