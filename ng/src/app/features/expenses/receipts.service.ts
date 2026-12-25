/* 📎 Receipt photos of an expense: on the user's Google Drive, listed in the expense's «files». */
import { Injectable, inject } from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { Drive, isDrive, type DriveFile } from '../../core/drive';
import { Photos } from '../../platform/photo';
import { NS, type Expense } from './expense.model';
import { receiptFileName } from './receipt-scan';

const PDF = 'application/pdf';
const isPdf = (f: File): boolean => f.type === PDF || /\.pdf$/i.test(f.name);

@Injectable({ providedIn: 'root' })
export class ReceiptsService {
  private readonly store = inject(DocsStore);
  private readonly drive = inject(Drive);
  private readonly photos = inject(Photos);

  /** false: the Drive is not connected yet (then photos cannot be saved) */
  async connected(): Promise<boolean> {
    return (await this.drive.accessToken(true)) !== null;
  }

  connectUrl(): Promise<string> {
    return this.drive.connectUrl();
  }

  /** puts files on the Drive and adds them to the expense; `progress(i)` before each one */
  async add(
    x: Expense,
    files: readonly (File | Blob)[],
    progress: (i: number) => void = () => undefined,
  ): Promise<DriveFile[]> {
    const up: DriveFile[] = [];
    for (const [i, f] of files.entries()) {
      progress(i + 1);
      const pdf = f instanceof File && isPdf(f);
      const blob = pdf ? f : await this.photos.shrink(f);
      up.push(
        await this.drive.upload(blob, {
          type: pdf ? PDF : blob.type || 'image/jpeg',
          kind: 'beleg',
          name: receiptFileName(x, x.files.length + i + 1, pdf),
        }),
      );
    }
    await this.setFiles(x.id, [...x.files, ...up]);
    return up;
  }

  async remove(x: Expense, file: DriveFile): Promise<void> {
    await this.setFiles(
      x.id,
      x.files.filter((f) => f.id !== file.id),
    );
    if (isDrive(file.id)) await this.drive.trash(file.id);
  }

  /** the files of a deleted expense go to the Drive's trash */
  async trashAll(files: readonly DriveFile[]): Promise<void> {
    for (const f of files) if (isDrive(f.id)) await this.drive.trash(f.id);
  }

  /** a picture to show (free it with URL.revokeObjectURL), or the Drive page of a PDF */
  async open(file: DriveFile): Promise<{ image: string } | { link: string }> {
    if (file.type === PDF) return { link: this.drive.link(file.id) };
    return { image: await this.drive.blobUrl(file.id) };
  }

  private async setFiles(id: string, files: DriveFile[]): Promise<void> {
    const rows = this.store.list(NS).rows() ?? [];
    const old = (rows.find((r) => r.id === id)?.data ?? {}) as object;
    await this.store.put(NS, id, { ...old, files });
  }
}
