/* 📎 Photos and PDFs attached to a record (receipts of an expense, CMR of a trip): the files go to the user's
   Google Drive, the record keeps the list ({id, type, name}[]) under a key («files», «cmr»), as in the old app. */
import { Injectable, inject } from '@angular/core';
import { Photos } from '../platform/photo';
import { DocsStore } from './docs-store';
import { Drive, isDrive, type DriveFile, type DriveKind } from './drive';

const PDF = 'application/pdf';
const isPdf = (f: File | Blob): boolean =>
  f.type === PDF || (f instanceof File && /\.pdf$/i.test(f.name));

export interface FilesOf {
  ns: string;
  id: string;
  /** «files» for expenses, «cmr» for trips */
  key: string;
  kind: DriveKind;
  /** the file's name on the Drive: n = its number in the record, pdf = whether it is a PDF */
  name: (n: number, pdf: boolean) => string;
}

@Injectable({ providedIn: 'root' })
export class DocFiles {
  private readonly store = inject(DocsStore);
  private readonly drive = inject(Drive);
  private readonly photos = inject(Photos);

  /** false: Google Drive is not connected yet */
  async connected(): Promise<boolean> {
    return (await this.drive.accessToken(true)) !== null;
  }

  connectUrl(): Promise<string> {
    return this.drive.connectUrl();
  }

  list(of: FilesOf): DriveFile[] {
    const data = (this.store.list(of.ns).rows() ?? []).find((r) => r.id === of.id)?.data as
      Record<string, unknown> | undefined;
    const files = data?.[of.key];
    return Array.isArray(files) ? (files as DriveFile[]) : [];
  }

  /** uploads (photos made smaller first) and adds them to the record; `progress(i)` before each one */
  async add(
    of: FilesOf,
    files: readonly (File | Blob)[],
    progress: (i: number) => void = () => undefined,
  ): Promise<void> {
    const have = this.list(of).length,
      up: DriveFile[] = [];
    for (const [i, f] of files.entries()) {
      progress(i + 1);
      const pdf = isPdf(f),
        blob = pdf ? f : await this.photos.shrink(f);
      up.push(
        await this.drive.upload(blob, {
          type: pdf ? PDF : blob.type || 'image/jpeg',
          kind: of.kind,
          name: of.name(have + i + 1, pdf),
        }),
      );
    }
    await this.set(of, [...this.list(of), ...up]);
  }

  async remove(of: FilesOf, file: DriveFile): Promise<void> {
    await this.set(
      of,
      this.list(of).filter((f) => f.id !== file.id),
    );
    if (isDrive(file.id)) await this.drive.trash(file.id);
  }

  /** files of a deleted record go to the Drive's trash */
  async trashAll(files: readonly DriveFile[]): Promise<void> {
    for (const f of files) if (isDrive(f.id)) await this.drive.trash(f.id);
  }

  /** a picture to show (free it with URL.revokeObjectURL), or the Drive page of a PDF */
  async open(file: DriveFile): Promise<{ image: string } | { link: string }> {
    if (file.type === PDF) return { link: this.drive.link(file.id) };
    return { image: await this.drive.blobUrl(file.id) };
  }

  private async set(of: FilesOf, files: DriveFile[]): Promise<void> {
    const old = ((this.store.list(of.ns).rows() ?? []).find((r) => r.id === of.id)?.data ??
      {}) as object;
    await this.store.put(of.ns, of.id, { ...old, [of.key]: files });
  }
}
