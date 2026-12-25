/* 📤 Excel export: choose a period, with or without links to the photos, and save the file. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorCode, isNetworkError } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { range, type Mode } from '../../../lib/analytics';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { periodLabel } from '../analytics/labels';
import { ReportService } from './report.service';

@Component({
  selector: 'tb-export-page',
  templateUrl: './export.page.html',
  styleUrl: './export.page.css',
  imports: [RouterLink, Card, Chips, Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportPage {
  private readonly report = inject(ReportService);
  private readonly i18n = inject(I18n);
  protected readonly mode = signal<Mode>('m');
  protected readonly off = signal(0);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly photos = signal(true);
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ key: string; params?: Record<string, string> } | null>(null);
  protected readonly modes = computed<Chip[]>(() =>
    (['m', 'q', 'y', 'c'] as const).map((v) => ({ value: v, label: this.i18n.t('ana.mode.' + v) })),
  );
  protected readonly r = computed(() => range(this.mode(), this.off(), this.from(), this.to()));
  protected readonly label = computed(() => periodLabel(this.r(), this.i18n));

  protected setMode(v: string): void {
    this.mode.set(v as Mode);
    this.off.set(0);
  }

  protected async make(): Promise<void> {
    this.busy.set(true);
    this.msg.set({ key: 'export.making' });
    try {
      this.msg.set(
        (await this.report.make(this.r().a, this.r().b, this.photos()))
          ? null
          : { key: 'ana.empty' },
      );
    } catch (e) {
      this.msg.set(
        isNetworkError(e)
          ? { key: 'export.offline' }
          : { key: 'expenses.msg.failed', params: { code: errorCode(e) } },
      );
    } finally {
      this.busy.set(false);
    }
  }
}
