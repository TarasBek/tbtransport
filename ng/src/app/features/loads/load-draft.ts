/* A new load before it is posted: empty, copied from an old one («again»), or offered to one driver.
   The dispatcher's list fills it; the form reads it. */
import { Injectable, signal } from '@angular/core';
import { type Load } from '../../lib/loads.model';

export interface Draft {
  /** a copy of this load */
  from?: Load;
  /** only for this driver */
  target?: { id: string; name: string };
}

@Injectable({ providedIn: 'root' })
export class LoadDraft {
  readonly draft = signal<Draft>({});
}
