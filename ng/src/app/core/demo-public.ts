/* The demo's public status page shows the demo driver's own status. */
import { Injectable, inject } from '@angular/core';
import { type StatusState } from '../lib/status';
import { PublicStatus } from './public-status';
import { StatusStore } from './status-store';

@Injectable()
export class DemoPublicStatus extends PublicStatus {
  private readonly own = inject(StatusStore);

  override async read(): Promise<StatusState | null> {
    await this.own.load();
    return this.own.state();
  }
}
