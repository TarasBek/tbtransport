/* 📎 The photos / PDFs of one record (receipts of an expense, CMR of a trip): open, add, delete.
   Asks to connect Google Drive first, as photos live only there. */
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
import { DocFiles, type FilesOf } from '../../core/doc-files';
import { type DriveFile } from '../../core/drive';
import { isNetworkError } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { Toasts } from '../../core/toasts';
import { Links } from '../../platform/links';
import { Button } from '../button/button';
import { Dialogs } from '../dialog/dialogs';
import { FilePick } from '../file-pick/file-pick';
import { Lightbox } from '../lightbox/lightbox';
import { TPipe } from '../pipes/t.pipe';
import { Sheet } from '../sheet/sheet';

@Component({
  selector: 'tb-files-sheet',
  templateUrl: './files-sheet.html',
  styleUrl: './files-sheet.css',
  imports: [Sheet, Button, FilePick, Lightbox, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilesSheet {
  private readonly docFiles = inject(DocFiles);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);
  readonly of = input.required<FilesOf>();
  /** the sheet's title, already translated */
  readonly heading = input.required<string>();
  readonly closed = output<void>();

  protected readonly busy = signal(false);
  protected readonly image = signal<string | null>(null);
  protected readonly files = computed(() => this.docFiles.list(this.of()));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closeImage());
  }

  protected async add(files: File[]): Promise<void> {
    if (!(await this.ensureDrive())) return;
    await this.run(async () => {
      await this.docFiles.add(this.of(), files, (i) =>
        this.toasts.show('receipts.uploading', { i, n: files.length }),
      );
      this.toasts.show('receipts.saved', { n: files.length });
    });
  }

  protected async open(f: DriveFile): Promise<void> {
    await this.run(async () => {
      const r = await this.docFiles.open(f);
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
    if (ok) await this.run(() => this.docFiles.remove(this.of(), f));
  }

  protected closeImage(): void {
    const u = this.image();
    if (u) URL.revokeObjectURL(u);
    this.image.set(null);
  }

  private async ensureDrive(): Promise<boolean> {
    if (await this.docFiles.connected().catch(() => false)) return true;
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '📁',
      title: t('receipts.connectTitle'),
      text: t('receipts.connectText'),
      ok: t('receipts.connect'),
      cancel: t('common.cancel'),
    });
    if (ok) await this.run(async () => this.links.open(await this.docFiles.connectUrl()));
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
