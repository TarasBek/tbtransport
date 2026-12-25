/* 🚐 My status: what logists see on the status link. The driver edits it here and saves; the logists' page stays
   the old one (its address must keep working). */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { errorCode } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { todayIso } from '../../lib/dates';
import { effective, nextMark, type StatusState } from '../../lib/status';
import { cleaned, missingAddl, unloadTarget, unloaded } from '../../lib/status-edit';
import { statusText, type TextLang } from '../../lib/status-text';
import { Links } from '../../platform/links';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Empty } from '../../shared/empty/empty';
import { PageHeader } from '../../shared/page-header/page-header';
import { TPipe } from '../../shared/pipes/t.pipe';
import { DayStrip } from './day-strip/day-strip';
import { NowCard } from './now-card/now-card';
import { PhotosCard } from './photos-card/photos-card';
import { PlanEditor } from './plan-editor/plan-editor';
import { StatusService } from './status.service';
import { TripCalc } from './trip-calc/trip-calc';
import { VehicleCard } from './vehicle-card/vehicle-card';

@Component({
  selector: 'tb-status-page',
  templateUrl: './status.page.html',
  styleUrl: './status.page.css',
  imports: [
    PageHeader,
    Card,
    Button,
    Empty,
    TPipe,
    NowCard,
    PlanEditor,
    DayStrip,
    PhotosCard,
    VehicleCard,
    TripCalc,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusPage {
  private readonly service = inject(StatusService);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);
  protected readonly today = todayIso();
  protected readonly d = linkedSignal(() => this.service.state());
  protected readonly link = this.service.link;
  protected readonly profile = this.service.profile;
  protected readonly vignettes = this.service.vignettes;
  protected readonly busy = signal(false);
  protected readonly message = signal<{ key: string; params?: Record<string, string> } | null>(
    null,
  );
  protected readonly copyLang = signal<TextLang>('en');
  protected readonly textLangs: TextLang[] = ['en', 'de', 'pl'];
  protected readonly text = computed(() => {
    const d = this.d();
    return d ? statusText(d, this.copyLang(), this.link(), this.today) : '';
  });
  protected readonly auto = computed(() => {
    const d = this.d(),
      e = d && effective(d, this.today);
    return e?.auto ? e : null;
  });
  protected readonly unloadCity = computed(() => {
    const d = this.d();
    return d ? unloadTarget(d, this.today).city : '';
  });

  constructor() {
    void this.service.load().catch(() => this.message.set({ key: 'errors.loadFailed' }));
  }

  protected set(patch: Partial<StatusState>): void {
    this.d.update((d) => d && { ...d, ...patch });
  }

  protected toggleDay(day: string): void {
    const d = this.d();
    if (!d) return;
    const mark = nextMark(d.days[day]),
      days = { ...d.days };
    if (mark) days[day] = mark;
    else delete days[day];
    this.set({ days });
  }

  protected async copy(): Promise<void> {
    const ok = await this.links.copy(this.text());
    this.message.set({ key: ok ? 'status.copy.done' : 'status.copy.manual' });
  }

  protected async unload(): Promise<void> {
    const d = this.d();
    if (!d) return;
    const city = this.unloadCity();
    if (!city) return this.message.set({ key: 'status.unload.needCity' });
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '✅',
      title: t('status.unload.title'),
      text: t('status.unload.text', { city }),
      note: t('status.unload.note'),
      ok: t('status.unload.ok'),
      cancel: t('common.cancel'),
    });
    if (ok) await this.save(unloaded(d, this.today));
  }

  protected async save(next = this.d()): Promise<void> {
    if (!next) return;
    const s = cleaned(next, this.today),
      miss = missingAddl(s, this.today);
    if (miss.length)
      return this.message.set({ key: 'status.save.addl', params: { list: miss.join(', ') } });
    this.busy.set(true);
    this.message.set({ key: 'status.save.saving' });
    try {
      const routesOk = await this.service.save(s);
      this.message.set({ key: routesOk ? 'status.save.done' : 'status.save.doneStraight' });
    } catch (e) {
      this.message.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    } finally {
      this.busy.set(false);
    }
  }
}
