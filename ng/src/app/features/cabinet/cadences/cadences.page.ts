/* 🚚 Cabinet → my cadences: start / finish, every cadence with its money, change the dates, delete, add an old one. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cadences } from '../../../core/cadences';
import { errorCode } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { Toasts } from '../../../core/toasts';
import { type Cadence } from '../../../lib/cadence';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { Empty } from '../../../shared/empty/empty';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { CadenceCard } from './cadence-card';
import { CadenceForm } from './cadence-form';
import { CadenceSums } from './cadence-sums';

const NEW = 'new';

@Component({
  selector: 'tb-cadences-page',
  templateUrl: './cadences.page.html',
  styleUrl: './cadences.page.css',
  imports: [RouterLink, Button, Card, Empty, CadenceCard, CadenceForm, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadencesPage {
  private readonly cadences = inject(Cadences);
  private readonly sums = inject(CadenceSums);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  /** the id being changed, «new» while adding an old one, '' otherwise */
  protected readonly editing = signal('');
  protected readonly NEW = NEW;
  protected readonly list = computed(() =>
    this.cadences.all().map((c) => ({ c, label: this.cadences.label(c), ...this.sums.of(c) })),
  );

  protected async remove(c: Cadence): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: t('cad.del.title'),
      text: this.cadences.label(c),
      note: t('cad.del.note'),
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    await this.cadences
      .remove(c.id)
      .catch((e: unknown) => this.toasts.show('expenses.msg.failed', { code: errorCode(e) }));
  }
}
