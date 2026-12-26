/* 🏢 Firm checks (owner only): dispatchers and drivers whose UID the EU database could not confirm wait here. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n';
import { Owner } from '../../core/owner';
import { splitFirms } from '../../lib/owner';
import { type FirmCheck } from '../../lib/owner.model';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { TPipe } from '../../shared/pipes/t.pipe';
import { FirmCard } from './firm-card';

@Component({
  selector: 'tb-owner-firms',
  imports: [RouterLink, Card, TPipe, FirmCard],
  templateUrl: './firms.page.html',
  styleUrl: './owner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirmsPage {
  private readonly owner = inject(Owner);
  private readonly i18n = inject(I18n);
  private readonly dialogs = inject(Dialogs);
  protected readonly list = signal<FirmCheck[] | null>(null);
  protected readonly err = signal('');
  protected readonly parts = computed(() => splitFirms(this.list() ?? []));

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.list.set(await this.owner.firms());
    } catch {
      this.err.set('own.fail');
    }
  }

  protected async decide(x: FirmCheck, ok: boolean): Promise<void> {
    const t = (k: string) => this.i18n.t(k);
    const title = ok
      ? t('own.fc.okQ')
      : x.status === 'ok'
        ? t('own.fc.blockQ')
        : t('own.fc.refuseQ');
    const btn = ok ? t('own.fc.ok') : x.status === 'ok' ? t('own.fc.block') : t('own.fc.refuse');
    if (
      !(await this.dialogs.confirm({
        icon: '🏢',
        title,
        text: (x.company ?? '') + (x.vat ? '\n' + x.vat : ''),
        ok: btn,
        cancel: t('common.cancel'),
        danger: !ok,
      }))
    )
      return;
    try {
      await this.owner.decide(x.id, ok);
    } catch {
      this.err.set('own.fail');
    }
    await this.load();
  }
}
