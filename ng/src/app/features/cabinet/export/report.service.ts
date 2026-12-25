/* 📤 The Excel report for the accountant: trips and expenses of a period, with links to the CMR and receipt photos
   (made «anyone with the link can view» on the Drive, once per file, as the old app does). */
import { Injectable, inject } from '@angular/core';
import { DocsStore } from '../../../core/docs-store';
import { Drive, isDrive } from '../../../core/drive';
import { KEYS, LocalSettings } from '../../../core/storage';
import { vrDef } from '../../../lib/expenses';
import { parseNum } from '../../../lib/money';
import { reportFile } from '../../../lib/report';
import { Files } from '../../../platform/files';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PARALLEL = 4;
const ISO_DAY = 10; // length of 2026-12-25
interface Row {
  id: string;
  data: unknown;
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly docs = inject(DocsStore);
  private readonly drive = inject(Drive);
  private readonly files = inject(Files);
  private readonly settings = inject(LocalSettings);

  /** false when there was nothing in the period */
  async make(a: string, b: string, photos: boolean): Promise<boolean> {
    const trips = this.docs.list('fahrtenbuch').rows() ?? [],
      exps = this.docs.list('ausgaben').rows() ?? [];
    const urls = photos ? await this.links(a, b, trips, exps) : new Map<string, string>();
    const f = reportFile({ a, b, trips, exps, urls, num: (v) => parseNum(v) ?? 0, vatBack: vrDef });
    if (!f.trips && !f.exps) return false;
    await this.files.save('TB-Transport_' + a + '_' + b + '.xlsx', f.bytes, XLSX);
    return true;
  }

  private async links(
    a: string,
    b: string,
    trips: Row[],
    exps: Row[],
  ): Promise<Map<string, string>> {
    const ids = [...this.fileIds(trips, 'cmr', a, b), ...this.fileIds(exps, 'files', a, b)].filter(
      isDrive,
    );
    const shared = new Set<string>(
      JSON.parse(this.settings.get(KEYS.driveShared) ?? '[]') as string[],
    );
    const todo = ids.filter((x) => !shared.has(x));
    const work = async (): Promise<void> => {
      for (let x = todo.pop(); x; x = todo.pop()) {
        await this.drive.share(x).catch(() => undefined); /* a deleted file just gets no link */
        shared.add(x);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
    this.settings.set(KEYS.driveShared, JSON.stringify([...shared]));
    return new Map(ids.map((x) => [x, this.drive.link(x)]));
  }

  private fileIds(rows: Row[], key: string, a: string, b: string): string[] {
    return rows.flatMap((r) => {
      const d = (r.data ?? {}) as Record<string, unknown>,
        day = String(d['date'] ?? '').slice(0, ISO_DAY);
      return day >= a && day <= b && Array.isArray(d[key])
        ? (d[key] as { id: string }[]).map((f) => f.id)
        : [];
    });
  }
}
