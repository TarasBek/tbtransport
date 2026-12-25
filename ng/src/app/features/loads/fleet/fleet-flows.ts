/* The questions of «My fleet»: join a firm with its code, a new code, send it, a driver's vehicle, remove, leave. */
import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../../../core/config';
import { I18n } from '../../../core/i18n';
import { LoadsStore, type CrewMember, type Fleet } from '../../../core/loads-store';
import { Links } from '../../../platform/links';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { LoadFlows } from '../load-flows';
import { type FleetAct } from './fleet-sheet';

const PUBLIC_SITE = 'https://tbtransport.online';

@Injectable()
export class FleetFlows {
  private readonly store = inject(LoadsStore);
  private readonly flows = inject(LoadFlows);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly cfg = inject(APP_CONFIG);
  private readonly i18n = inject(I18n);
  private readonly t = (k: string, p?: Record<string, string | number>): string =>
    this.i18n.t(k, p);

  /** → true when the fleet changed */
  async act(a: FleetAct, f: Fleet): Promise<boolean> {
    if (a === 'code') return this.flows.act(() => this.store.fleetCode());
    if (a === 'share') {
      const text = this.t('fleet.invite') + ': ' + (f.code ?? ''),
        url = (this.cfg.publicBaseUrl || PUBLIC_SITE).replace(/\/$/, '');
      if (!(await this.links.share('TB Transport', text, url).catch(() => true)))
        await this.links.copy(text + ' ' + url); /* no share sheet: copied */
      return false;
    }
    if (a === 'join') return this.join();
    const ok = await this.dialogs.confirm({
      title: this.t('fleet.leaveTitle'),
      ok: this.t('fleet.leave'),
      cancel: this.t('common.cancel'),
      danger: true,
    });
    return (
      ok && this.flows.act(() => this.store.fleetSet(this.store.uid(), null, true), 'firm.saved')
    );
  }

  private async join(): Promise<boolean> {
    const c = await this.dialogs.prompt({
      title: '🚚 ' + this.t('fleet.codeTitle'),
      placeholder: 'AB12CD34',
      ok: this.t('fleet.join'),
      cancel: this.t('common.cancel'),
    });
    if (!c?.trim()) return false;
    return this.flows.act(() => this.store.fleetJoin(c.trim()), 'fleet.joined');
  }

  async vehicle(x: CrewMember): Promise<boolean> {
    const v = await this.dialogs.prompt({
      title: '🚐 ' + (x.name ?? ''),
      text: this.t('fleet.vehicleText'),
      value: x.vehicle ?? '',
      placeholder: 'Fiat Doblo · W-1234AB',
      ok: this.t('common.save'),
      cancel: this.t('common.cancel'),
    });
    return v !== null && this.flows.act(() => this.store.fleetSet(x.id, v, false));
  }

  async remove(x: CrewMember): Promise<boolean> {
    const ok = await this.dialogs.confirm({
      title: this.t('fleet.removeTitle'),
      text: x.name ?? '',
      ok: this.t('form.remove'),
      cancel: this.t('common.cancel'),
      danger: true,
    });
    return ok && this.flows.act(() => this.store.fleetSet(x.id, null, true));
  }
}
