/* 📤 Excel export: choose a period, with or without links to the photos, and save the file. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorCode, isNetworkError } from '../../../core/errors';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { createPeriod } from '../period/period';
import { PeriodBar } from '../period/period-bar';
import { ReportService } from './report.service';

@Component({
  selector: 'tb-export-page',
  templateUrl: './export.page.html',
  styleUrl: './export.page.css',
  imports: [RouterLink, Card, PeriodBar, Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportPage {
  private readonly report = inject(ReportService);
  protected readonly period = createPeriod();
  protected readonly photos = signal(true);
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ key: string; params?: Record<string, string> } | null>(null);

  protected async make(): Promise<void> {
    const r = this.period.range();
    this.busy.set(true);
    this.msg.set({ key: 'export.making' });
    try {
      this.msg.set((await this.report.make(r.a, r.b, this.photos())) ? null : { key: 'ana.empty' });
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
