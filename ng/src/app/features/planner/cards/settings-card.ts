/* ⚙️ Car, diesel and tariffs: consumption, diesel price, toll classes, and every tariff (kept in this browser). */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { parseNum } from '../../../lib/money';
import { DP_DATE, flag } from '../../../lib/planner/countries';
import { type PlCfg } from '../../../lib/planner/model';
import { country, vigLabel } from '../../../lib/planner/notes';
import { KM0, SP0, VIG0 } from '../../../lib/planner/tariffs';
import { Fold } from '../../../shared/fold/fold';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerCfg } from '../planner-cfg';
import { PlannerText } from '../planner-text';

type Table = 'vig' | 'km' | 'sp';

@Component({
  selector: 'tb-pl-settings',
  imports: [Fold, TPipe],
  templateUrl: './settings-card.html',
  styleUrl: './settings-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsCard {
  private readonly store = inject(PlannerCfg);
  private readonly f = inject(PlannerText).f;
  protected readonly cfg = this.store.cfg;
  protected readonly open = signal(false);
  protected readonly date = DP_DATE;
  protected readonly auto = computed(() => this.cfg().dmode !== 'fix');
  protected readonly vig = computed(() =>
    Object.keys(VIG0).map((cc) => ({
      cc,
      name: flag(cc) + ' ' + country(this.f, cc),
      opts: VIG0[cc].map((x, i) => ({
        key: cc + '_' + i,
        label: vigLabel(this.f, x[0]),
        v: this.num(this.cfg().vig[cc + '_' + i] ?? x[1]),
      })),
    })),
  );
  protected readonly km = computed(() =>
    Object.keys(KM0)
      .filter((cc) => KM0[cc] > 0)
      .map((cc) => ({
        key: cc,
        name: flag(cc) + ' ' + country(this.f, cc),
        v: this.num(this.cfg().km[cc] ?? KM0[cc]),
      })),
  );
  protected readonly sp = computed(() =>
    SP0.map((s) => ({
      key: s.id,
      name: flag(s.cc) + ' ' + this.f.t('pl.sp.' + s.id),
      v: this.num(this.cfg().sp[s.id] ?? s.p),
    })),
  );

  protected num(v: number): string {
    return String(v).replace('.', ',');
  }
  protected set(k: 'l100' | 'diesel', v: string): void {
    const n = parseNum(v);
    if (n != null) this.store.patch({ [k]: n });
  }
  protected cls(k: 'ptcls' | 'itcls' | 'frcls', v: string): void {
    this.store.patch({ [k]: v === '2' ? 2 : 1 });
  }
  protected dmode(v: string): void {
    this.store.patch({ dmode: v });
  }
  protected tariff(t: Table, key: string, v: string): void {
    const n = parseNum(v);
    if (n == null) return;
    const c: PlCfg = this.cfg();
    this.store.patch({ [t]: { ...c[t], [key]: n } });
  }
  protected reset(): void {
    this.store.patch({ vig: {}, km: {}, sp: {} });
    this.open.set(true);
  }
}
