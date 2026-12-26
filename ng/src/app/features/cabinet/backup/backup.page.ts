/* 💾 Cabinet → backup: once a week a copy of the records goes to the user's Google Drive by itself; pick a date
   (or a file) to restore. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Backup } from '../../../core/backup';
import { isNetworkError } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { isoDate } from '../../../lib/dates';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';

type Msg = { key: string; params?: Record<string, string | number>; ok?: boolean } | null;

@Component({
  selector: 'tb-backup-page',
  imports: [RouterLink, Button, Card, FilePick, TPipe, TbDatePipe],
  templateUrl: './backup.page.html',
  styleUrls: ['../home/cabinet.page.css', '../profile/profile.page.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackupPage {
  private readonly backup = inject(Backup);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  /** the last copy (ISO day), '' when none yet, null while loading */
  protected readonly last = signal<string | null>(null);
  /** copies on the Drive; null: the Drive is not connected; undefined: loading */
  protected readonly copies = signal<{ id: string; at: string }[] | null | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly msg = signal<Msg>(null);

  constructor() {
    void this.refresh();
  }

  private async refresh(): Promise<void> {
    try {
      const at = await this.backup.lastAt();
      this.last.set(at ? isoDate(new Date(at)) : '');
      this.copies.set(await this.backup.copies());
    } catch (e) {
      this.copies.set(null);
      this.msg.set({ key: isNetworkError(e) ? 'grp.err.net' : 'backup.fail' });
    }
  }

  protected async now(): Promise<void> {
    this.busy.set(true);
    try {
      const made = await this.backup.makeNow();
      this.msg.set(made ? { key: 'backup.made', ok: true } : { key: 'backup.empty' });
      await this.refresh();
    } catch (e) {
      this.msg.set({ key: isNetworkError(e) ? 'grp.err.net' : 'backup.fail' });
    }
    this.busy.set(false);
  }

  protected async fromDrive(id: string): Promise<void> {
    try {
      await this.restore(await this.backup.read(id));
    } catch (e) {
      this.msg.set({ key: isNetworkError(e) ? 'grp.err.net' : 'backup.fail' });
    }
  }

  protected async fromFile(files: File[]): Promise<void> {
    const f = files[0];
    if (!f) return;
    try {
      await this.restore(JSON.parse(await f.text()) as unknown);
    } catch {
      this.msg.set({ key: 'backup.notCopy' });
    }
  }

  private async restore(j: unknown): Promise<void> {
    const ok = await this.dialogs.confirm({
      icon: '💾',
      title: this.i18n.t('backup.askTitle'),
      text: this.i18n.t('backup.askText'),
      ok: this.i18n.t('backup.restore'),
      cancel: this.i18n.t('common.cancel'),
    });
    if (!ok) return;
    this.busy.set(true);
    try {
      const n = await this.backup.restore(j);
      this.msg.set({ key: 'backup.restored', params: { n }, ok: true });
    } catch (e) {
      this.msg.set({
        key: e instanceof Error && e.message === 'not_backup' ? 'backup.notCopy' : 'backup.fail',
      });
    }
    this.busy.set(false);
  }
}
