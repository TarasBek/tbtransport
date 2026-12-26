/* 💾 Backup copies: the file the app writes once a week to the user's Google Drive, and reading it back
   (also copies made by the old app and the first export from Claude). */

export interface BackupDoc {
  id: string;
  data: unknown;
}
export interface BackupFile {
  app: 'TB Transport';
  version: 1;
  exportedAt: string;
  email: string;
  docs: Record<string, BackupDoc[]>;
  status: unknown;
}
/** the Drive copy's own bookkeeping row (not copied) */
export const BACKUP_ROW = { ns: '_profile', id: 'gdbackup' };
/** a copy is made after a week; the newest 8 are kept */
export const BACKUP_EVERY_MS = 7 * 864e5;
export const BACKUP_KEEP = 8;
export const BACKUP_TAG = 'backupfile';
const OLD_NS = ['fahrtenbuch', 'ausgaben', 'planer'];

/** rows → the copy; n = real records (no settings or hidden rows): an empty copy is never saved */
export function makeBackup(
  rows: { ns: string; id: string; data: unknown }[],
  status: unknown,
  email: string,
  now: Date,
) {
  const docs: Record<string, BackupDoc[]> = {};
  let n = 0;
  for (const r of rows) {
    if (r.ns === BACKUP_ROW.ns && r.id === BACKUP_ROW.id) continue;
    (docs[r.ns] ??= []).push({ id: r.id, data: r.data });
    if (r.ns[0] !== '_' && r.id !== 'settings') n++;
  }
  const out: BackupFile = {
    app: 'TB Transport',
    version: 1,
    exportedAt: now.toISOString(),
    email,
    docs,
    status,
  };
  return { n, out };
}
export const backupName = (now: Date) => 'TB-Transport ' + now.toISOString().slice(0, 10) + '.json';

/** the records of a copy by area (ns); null when the file is not a TB Transport copy */
export function backupDocs(
  j: unknown,
): { docs: Record<string, BackupDoc[]>; status: unknown } | null {
  if (!j || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  const docs = { ...((o['docs'] as Record<string, BackupDoc[]> | undefined) ?? {}) };
  for (const ns of OLD_NS) if (Array.isArray(o[ns]) && !docs[ns]) docs[ns] = o[ns] as BackupDoc[];
  if (o['app'] !== 'TB Transport' && !Object.keys(docs).length) return null;
  return { docs, status: o['status'] ?? null };
}
