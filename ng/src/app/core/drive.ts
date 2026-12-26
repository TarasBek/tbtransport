/* 📁 The user's own Google Drive (photos of receipts and CMR live only there, in the folder «TB Transport»).
   The Supabase function «google-drive» keeps the permission and hands out short tokens; files go straight
   between the phone and Google. Stored ids look like «gd:<file id>» (same as the old app). */
import { Injectable, inject } from '@angular/core';
import { SUPABASE } from './supabase';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;
const TOKEN_MARGIN_S = 300;
const TOKEN_LIFE_S = 3600;
const RETRY_NOT_CONNECTED_MS = 60_000;
const MS = 1000;

export type DriveKind = 'beleg' | 'cmr' | 'docs' | 'backup';
const FOLDER_NAME: Record<DriveKind | 'root', string> = {
  root: 'TB Transport',
  beleg: 'Receipts',
  cmr: 'CMR',
  docs: 'Documents',
  backup: 'Backup',
};
export interface DriveFile {
  id: string;
  type: string;
  name: string;
}

export const isDrive = (id: string): boolean => id.startsWith('gd:');
const fileId = (id: string): string => encodeURIComponent(id.slice(3));

class DriveError extends Error {
  constructor(readonly status: number) {
    super('Google Drive: HTTP ' + status);
  }
}

@Injectable({ providedIn: 'root' })
export class Drive {
  private readonly sb = inject(SUPABASE);
  private token: string | null = null;
  private tokenUntil = 0;
  private offUntil = 0;
  private readonly folders = new Map<string, string>();

  /** the function's answer to an action (status, token, connect, disconnect) */
  async call<T>(action: string): Promise<T> {
    const { data, error } = await this.sb.functions.invoke('google-drive', { body: { action } });
    if (error) throw error;
    if (!data || data.error) throw new Error(data?.error ?? 'google-drive');
    return data as T;
  }

  /** null when the Drive is not connected */
  async accessToken(force = false): Promise<string | null> {
    if (!force && this.token && Date.now() < this.tokenUntil) return this.token;
    if (!force && Date.now() < this.offUntil) return null;
    const j = await this.call<{ token?: string; expires?: number }>('token');
    this.token = j.token ?? null;
    if (!this.token) {
      this.offUntil = Date.now() + RETRY_NOT_CONNECTED_MS;
      return null;
    }
    this.offUntil = 0;
    this.tokenUntil = Date.now() + ((j.expires ?? TOKEN_LIFE_S) - TOKEN_MARGIN_S) * MS;
    return this.token;
  }

  /** the address where Google asks the user to allow the app (opened in the browser) */
  connectUrl(): Promise<string> {
    return this.call<{ url: string }>('connect').then((j) => j.url);
  }

  async upload(
    blob: Blob,
    o: { type: string; name: string; kind: DriveKind; tag?: string },
  ): Promise<DriveFile> {
    try {
      return await this.put(blob, o);
    } catch (e) {
      if (!(e instanceof DriveError) || e.status !== NOT_FOUND) throw e;
      this.folders.clear(); /* the folder was deleted on the Drive: make it again */
      return this.put(blob, o);
    }
  }

  /** connected or not, and whether the server part is set up at all */
  status(): Promise<{ connected?: boolean; configured?: boolean }> {
    return this.call('status');
  }

  async disconnect(): Promise<void> {
    await this.call('disconnect');
    this.token = null;
    this.folders.clear();
  }

  /** «anyone with the link can view» – so the accountant can open photos from the Excel report */
  async share(id: string): Promise<void> {
    await this.req(API + '/' + fileId(id) + '/permissions?fields=id', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: '{"role":"reader","type":"anyone"}',
    });
  }

  link(id: string): string {
    return 'https://drive.google.com/file/d/' + fileId(id) + '/view';
  }

  /** a local address of the file's picture; the caller frees it with URL.revokeObjectURL */
  async blobUrl(id: string): Promise<string> {
    return URL.createObjectURL(
      await (await this.req(API + '/' + fileId(id) + '?alt=media')).blob(),
    );
  }

  /** files with a mark (e.g. backup copies), newest first */
  async list(tag: string): Promise<{ id: string; at: string }[]> {
    const q = `trashed=false and appProperties has { key='tb' and value='${tag}' }`;
    const r = await this.req(
      API +
        '?pageSize=100&fields=files(id,createdTime)&orderBy=createdTime desc&q=' +
        encodeURIComponent(q),
    );
    return ((await r.json()) as { files: { id: string; createdTime: string }[] }).files.map(
      (f) => ({ id: 'gd:' + f.id, at: f.createdTime }),
    );
  }

  async text(id: string): Promise<string> {
    return (await this.req(API + '/' + fileId(id) + '?alt=media')).text();
  }

  /** to the Drive's trash, so a mistake can be undone for 30 days */
  async trash(id: string): Promise<void> {
    try {
      await this.req(API + '/' + fileId(id) + '?fields=id', {
        method: 'PATCH',
        headers: JSON_HEADERS,
        body: '{"trashed":true}',
      });
    } catch (e) {
      if (!(e instanceof DriveError) || e.status !== NOT_FOUND) throw e;
    }
  }

  private async put(
    blob: Blob,
    o: { type: string; name: string; kind: DriveKind; tag?: string },
  ): Promise<DriveFile> {
    const dir = await this.folder(o.kind, await this.folder('root'));
    const b = 'tb' + crypto.randomUUID();
    const meta = JSON.stringify({
      name: o.name,
      parents: [dir],
      appProperties: { tb: o.tag ?? 'file' },
    });
    const body = new Blob([
      `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${o.type}\r\n\r\n`,
      blob,
      `\r\n--${b}--`,
    ]);
    const r = await this.req(UPLOAD + '?uploadType=multipart&fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + b },
      body,
    });
    return { id: 'gd:' + ((await r.json()) as { id: string }).id, type: o.type, name: o.name };
  }

  /** the app's folder of a kind, found by its mark (so renaming it on the Drive is fine) or made */
  private async folder(kind: DriveKind | 'root', parent?: string): Promise<string> {
    const known = this.folders.get(kind);
    if (known) return known;
    const q = `mimeType='${FOLDER}' and trashed=false and appProperties has { key='tb' and value='${kind}' }`;
    const found = (
      (await (
        await this.req(API + '?fields=files(id)&orderBy=createdTime&q=' + encodeURIComponent(q))
      ).json()) as { files: { id: string }[] }
    ).files[0];
    const made =
      found ??
      ((await (
        await this.req(API + '?fields=id', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            name: FOLDER_NAME[kind],
            mimeType: FOLDER,
            appProperties: { tb: kind },
            parents: parent ? [parent] : undefined,
          }),
        })
      ).json()) as { id: string });
    this.folders.set(kind, made.id);
    return made.id;
  }

  private async req(url: string, opt: RequestInit = {}, again = false): Promise<Response> {
    const t = await this.accessToken(again);
    if (!t) throw new Error('drive_not_connected');
    const r = await fetch(url, {
      ...opt,
      headers: {
        Authorization: 'Bearer ' + t,
        ...(opt.headers as Record<string, string> | undefined),
      },
    });
    if (r.status === UNAUTHORIZED && !again) return this.req(url, opt, true);
    if (!r.ok) throw new DriveError(r.status);
    return r;
  }
}
