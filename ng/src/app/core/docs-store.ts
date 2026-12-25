/* 📚 The user's records, one list per page («ns»: ausgaben, fahrtenbuch …) in the Supabase table `docs`.
   A screen asks for a list and gets a signal; saving works without internet too (it waits on the phone). */
import { type Signal } from '@angular/core';
import { type DocRow } from './offline-db';

export interface DocList {
  /** null while loading the first time */
  readonly rows: Signal<DocRow[] | null>;
  /** a translation key when the list could not be loaded */
  readonly error: Signal<string | null>;
}

export abstract class DocsStore {
  abstract list(ns: string): DocList;
  abstract put(ns: string, id: string, data: unknown): Promise<void>;
  abstract remove(ns: string, id: string): Promise<void>;
}
