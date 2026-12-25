/* ＋ A new load (or an offer to one driver): places, dates, stops, cargo, vehicle, price, templates.
   Kilometres are counted as soon as both places are known. Posting goes through tb_load_post. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocsStore } from '../../../core/docs-store';
import { errorCode, isNetworkError } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { LoadPlaces } from '../../../core/load-places';
import { LogistStore } from '../../../core/logist-store';
import { Toasts } from '../../../core/toasts';
import { todayIso } from '../../../lib/dates';
import { type LoadPlace } from '../../../lib/load-place';
import {
  emptyForm,
  formOfLoad,
  formOfTemplate,
  formProblem,
  postOf,
  templateOfForm,
  type LoadForm,
  type OldTemplate,
} from '../../../lib/load-form';
import { errKey, PAY_DAYS } from '../../../lib/loads';
import { WHO_FIRST } from '../../../lib/load-form';
import { parseNum } from '../../../lib/money';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { LoadDraft } from '../load-draft';
import { CargoFields } from './cargo-fields';
import { PlaceInput } from './place-input';
import { WhenFields } from './when-fields';

const MAX_TEMPLATES = 30;
const HOUR = 60;

@Component({
  selector: 'tb-load-form-page',
  imports: [RouterLink, WhenFields, Button, Card, TPipe, CargoFields, PlaceInput],
  templateUrl: './load-form.page.html',
  styleUrls: ['./form.css', './load-form.page.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadFormPage {
  private readonly lg = inject(LogistStore);
  private readonly docs = inject(DocsStore);
  private readonly places = inject(LoadPlaces);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private readonly draft = inject(LoadDraft).draft();
  protected readonly target = this.draft.target ?? null;
  protected readonly v = signal<LoadForm>(
    this.draft.from ? formOfLoad(this.draft.from) : emptyForm(),
  );
  protected readonly err = signal<[string, string] | null>(null);
  protected readonly busy = signal(false);
  protected readonly way = signal<{ km: number; min: number } | null>(null);
  protected readonly wayNote = signal('');
  protected readonly today = todayIso();
  protected readonly payDays = PAY_DAYS;
  protected readonly whoList = WHO_FIRST;
  protected readonly hour = HOUR;
  protected readonly loadKeys = ['ld', 'l1', 'l2'] as const;
  protected readonly unloadKeys = ['ud', 'u1', 'u2'] as const;
  private waySeq = 0;

  protected readonly templates = computed(
    () =>
      (
        this.docs
          .list('_mk')
          .rows()
          ?.find((r) => r.id === 'tpl')?.data as { list?: OldTemplate[] } | undefined
      )?.list ?? [],
  );
  protected readonly hasPartners = computed(() => (this.lg.data()?.partners.length ?? 0) > 0);
  protected readonly perKm = computed(() => {
    const p = parseNum(this.v().price),
      km = this.way()?.km;
    return p && km ? (p / km).toFixed(2) : '';
  });

  constructor() {
    if (this.v().from && this.v().to) void this.countKm();
  }

  protected patch(p: Partial<LoadForm>): void {
    this.v.update((x) => ({ ...x, ...p }));
  }
  protected set(k: keyof LoadForm, val: string): void {
    this.patch({ [k]: val });
  }
  protected setPlace(k: 'from' | 'to', p: LoadPlace | null): void {
    this.patch({ [k]: p });
    void this.countKm();
  }
  protected addStop(): void {
    this.patch({ stops: [...this.v().stops, { t: 'l', place: null, date: '', time: '' }] });
  }
  protected stop(j: number, p: Partial<LoadForm['stops'][number]>): void {
    this.patch({ stops: this.v().stops.map((s, i) => (i === j ? { ...s, ...p } : s)) });
    if ('place' in p) void this.countKm();
  }
  protected dropStop(j: number): void {
    this.patch({ stops: this.v().stops.filter((_, i) => i !== j) });
    void this.countKm();
  }

  /** kilometres and driving time through all points */
  private async countKm(): Promise<{ km: number; min: number } | null> {
    const v = this.v(),
      n = ++this.waySeq;
    this.way.set(null);
    if (!v.from || !v.to) return null;
    this.wayNote.set('form.counting');
    const pts = [
      v.from.p,
      ...v.stops.filter((s) => s.place).map((s) => (s.place as LoadPlace).p),
      v.to.p,
    ];
    const r = await this.places.route(pts).catch(() => null);
    if (n !== this.waySeq) return r;
    this.way.set(r);
    this.wayNote.set(r ? '' : 'form.noKm');
    return r;
  }

  protected useTemplate(i: string): void {
    const t = this.templates()[Number(i)];
    if (!t) return;
    this.v.set(formOfTemplate(t));
    this.toasts.show('form.tplUsed', { name: t.name });
    void this.countKm();
  }

  protected async saveTemplate(): Promise<void> {
    const v = this.v(),
      name = await this.dialogs.prompt({
        title: '💾 ' + this.i18n.t('form.tplSave'),
        text: this.i18n.t('form.tplText'),
        value: v.from && v.to ? v.from.label.split(',')[0] + ' → ' + v.to.label.split(',')[0] : '',
        placeholder: 'Wien → Graz',
        ok: this.i18n.t('common.save'),
        cancel: this.i18n.t('common.cancel'),
      });
    if (!name?.trim()) return;
    const list = [
      templateOfForm(name.trim(), v),
      ...this.templates().filter((t) => t.name !== name.trim()),
    ].slice(0, MAX_TEMPLATES);
    await this.docs.put('_mk', 'tpl', { list });
    this.toasts.show('form.tplSaved');
  }

  protected async dropTemplate(i: string): Promise<void> {
    const t = this.templates()[Number(i)];
    if (!t) return;
    const ok = await this.dialogs.confirm({
      title: this.i18n.t('form.tplDel', { name: t.name }),
      ok: this.i18n.t('common.delete'),
      cancel: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (ok) await this.docs.put('_mk', 'tpl', { list: this.templates().filter((x) => x !== t) });
  }

  protected async post(): Promise<void> {
    const v = this.v(),
      problem = formProblem(v, this.today);
    this.err.set(problem);
    if (problem) return this.toasts.show(problem[0]);
    this.busy.set(true);
    try {
      const w = this.way() ?? (await this.countKm());
      await this.lg.post(postOf(v, w?.km ?? null, this.target?.id ?? null));
      this.toasts.show(this.target ? 'form.sentDriver' : 'form.posted');
      await this.router.navigateByUrl('/loads');
    } catch (e) {
      const code = errorCode(e);
      this.err.set([errKey(code) ?? (isNetworkError(e) ? 'loads.err.net' : 'loads.err.other'), '']);
    } finally {
      this.busy.set(false);
    }
  }
}
