/* 📎 The receipts of one expense: open, add (camera, gallery or PDF), delete. Asks to connect Google Drive first. */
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
import { isNetworkError } from '../../../core/errors';
import { type DriveFile } from '../../../core/drive';
import { Toasts } from '../../../core/toasts';
import { Links } from '../../../platform/links';
import { Button } from '../../../shared/button/button';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { Lightbox } from '../../../shared/lightbox/lightbox';
import { Sheet } from '../../../shared/sheet/sheet';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { type Expense } from '../expense.model';
import { ReceiptsService } from '../receipts.service';

@Component({
  selector: 'tb-receipts-sheet',
  templateUrl: './receipts-sheet.html',
  styleUrl: './receipts-sheet.css',
  imports: [Sheet, Button, FilePick, Lightbox, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptsSheet {
  private readonly receipts = inject(ReceiptsService);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);
  readonly expense = input.required<Expense>();
  readonly closed = output<void>();

  protected readonly busy = signal(false);
  protected readonly image = signal<string | null>(null);
  protected readonly files = computed(() => this.expense().files);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closeImage());
  }

  protected async add(files: File[]): Promise<void> {
    if (!(await this.ensureDrive())) return;
    await this.run(async () => {
      await this.receipts.add(this.expense(), files, (i) =>
        this.toasts.show('receipts.uploading', { i, n: files.length }),
      );
      this.toasts.show('receipts.saved', { n: files.length });
    });
  }

  protected async open(f: DriveFile): Promise<void> {
    await this.run(async () => {
      const r = await this.receipts.open(f);
      if ('link' in r) this.links.open(r.link);
      else this.image.set(r.image);
    });
  }

  protected async remove(f: DriveFile): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: t('receipts.delTitle'),
      text: t('receipts.delText'),
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      danger: true,
    });
    if (ok) await this.run(() => this.receipts.remove(this.expense(), f));
  }

  protected closeImage(): void {
    const u = this.image();
    if (u) URL.revokeObjectURL(u);
    this.image.set(null);
  }

  /** Google Drive must be connected for photos; offers to connect it in the browser */
  private async ensureDrive(): Promise<boolean> {
    if (await this.receipts.connected().catch(() => false)) return true;
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '📁',
      title: t('receipts.connectTitle'),
      text: t('receipts.connectText'),
      ok: t('receipts.connect'),
      cancel: t('common.cancel'),
    });
    if (ok) await this.run(async () => this.links.open(await this.receipts.connectUrl()));
    return false;
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
    } catch (e) {
      this.toasts.show(isNetworkError(e) ? 'receipts.offline' : 'receipts.failed');
    } finally {
      this.busy.set(false);
    }
  }
}
