/* 🏢 «My firm»: data for transport orders and invoices, UID check, CMR insurance, document dates, bank. */
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth';
import { Drive } from '../../../core/drive';
import { errorCode, isNetworkError } from '../../../core/errors';
import { Firm } from '../../../core/firm';
import { I18n } from '../../../core/i18n';
import { MeService, type Me } from '../../../core/me';
import { Toasts } from '../../../core/toasts';
import { todayIso } from '../../../lib/dates';
import { ccOf, cleanIban, cleanVat, firmMissing, firmProblem, locks } from '../../../lib/firm';
import { Photos } from '../../../platform/photo';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { TPipe } from '../../../shared/pipes/t.pipe';

type Form = Record<string, string> & { small?: string };
const TEXT = [
  'company',
  'addr',
  'zip',
  'city',
  'country',
  'email',
  'vat',
  'gisa',
  'ins_company',
  'ins_until',
  'lic_until',
  'dl_until',
  'iban',
  'bic',
  'bank',
];

@Component({
  selector: 'tb-firm-page',
  imports: [NgTemplateOutlet, RouterLink, Button, Card, FilePick, TPipe],
  templateUrl: './firm.page.html',
  styleUrl: './firm.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirmPage {
  private readonly firm = inject(Firm);
  private readonly meService = inject(MeService);
  private readonly auth = inject(Auth);
  private readonly drive = inject(Drive);
  private readonly photo = inject(Photos);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly i18n = inject(I18n);
  protected readonly me = this.meService.me;
  protected readonly v = signal<Form>({});
  protected readonly small = signal(false);
  protected readonly err = signal('');
  protected readonly busy = signal(false);
  protected readonly uploading = signal(false);
  protected readonly driver = computed(() => this.me()?.role !== 'logist');
  protected readonly lock = computed(() => locks(this.me() ?? {}));
  protected readonly status = computed(() => {
    const m = this.me();
    return m?.vat && m.vat_status ? 'firm.st.' + m.vat_status : '';
  });

  constructor() {
    void this.start();
  }

  private async start(): Promise<void> {
    const me = await this.firm.refresh().catch(() => this.me());
    this.fill(me);
  }

  private fill(me: Me | null): void {
    const f = me?.firm ?? {},
      b = this.firm.bank();
    this.v.set({
      company: me?.company ?? '',
      addr: f.addr ?? '',
      zip: f.zip ?? '',
      city: f.city ?? '',
      country: f.country || ccOf(me ?? {}) || 'AT',
      email: f.email || (this.auth.user()?.email ?? ''),
      vat: me?.vat ?? '',
      gisa: f.gisa ?? '',
      ins_company: me?.ins_company ?? '',
      ins_until: me?.ins_until ?? '',
      lic_until: me?.lic_until ?? '',
      dl_until: me?.dl_until ?? '',
      iban: b.iban ?? '',
      bic: b.bic ?? '',
      bank: b.bank ?? '',
    });
    this.small.set(!!b.small);
  }

  protected set(k: string, val: string): void {
    this.v.update((x) => ({ ...x, [k]: val }));
  }

  protected async save(): Promise<void> {
    const v = this.cleaned(),
      problem = firmProblem({ country: v['country'], iban: v['iban'], email: v['email'] });
    this.err.set(problem ?? '');
    if (problem) return;
    if (!(await this.renameOk(v))) return;
    this.busy.set(true);
    try {
      await this.store(v);
      if (await this.checkVat(v)) return;
      const miss = firmMissing(v, this.driver(), !!this.me()?.ins_file, todayIso());
      this.toasts.show(miss.length ? 'firm.savedMissing' : 'firm.saved', {
        list: miss.map((k) => this.i18n.t(k)).join(', '),
      });
    } catch (e) {
      this.err.set(isNetworkError(e) ? 'firm.err.net' : errorCode(e));
    } finally {
      this.busy.set(false);
    }
  }

  private cleaned(): Form {
    const v = { ...this.v() };
    for (const k of TEXT) v[k] = String(v[k] ?? '').trim();
    v['country'] = v['country'].toUpperCase();
    v['iban'] = cleanIban(v['iban']);
    v['bic'] = cleanIban(v['bic']);
    this.v.set(v);
    return v;
  }

  /** a checked firm that changes its name is checked again: ask first */
  private async renameOk(v: Form): Promise<boolean> {
    const me = this.me();
    if (!(
      this.lock().recheck &&
      me?.vat_status === 'ok' &&
      v['company'] &&
      v['company'] !== (me.company ?? '')
    ))
      return true;
    return this.dialogs.confirm({
      title: this.i18n.t('firm.rename.title'),
      text: this.i18n.t('firm.rename.text'),
      ok: this.i18n.t('firm.rename.ok'),
      cancel: this.i18n.t('common.cancel'),
    });
  }

  private async store(v: Form): Promise<void> {
    const me = await this.firm.save({
      company: v['company'],
      addr: v['addr'],
      zip: v['zip'],
      city: v['city'],
      country: v['country'],
      email: v['email'],
      gisa: v['gisa'],
      ins_company: v['ins_company'],
      ins_until: v['ins_until'],
    });
    if (!this.driver()) return;
    await this.firm.saveBank({
      iban: v['iban'],
      bic: v['bic'],
      bank: v['bank'],
      small: this.small(),
    });
    if (v['lic_until'] !== (me.lic_until ?? '') || v['dl_until'] !== (me.dl_until ?? ''))
      await this.firm.dates(v['lic_until'] || null, v['dl_until'] || null);
  }

  /** a new or changed UID goes to the EU check; → true when the check answered (the toast says how) */
  private async checkVat(v: Form): Promise<boolean> {
    const me = this.me(),
      nv = cleanVat(v['vat']);
    if (
      !me ||
      this.lock().vat ||
      !nv ||
      (nv === (me.vat ?? '') && me.vat_status && me.vat_status !== 'no')
    )
      return false;
    if (!me.phone || !me.name) {
      this.err.set('firm.err.profile');
      return true;
    }
    this.toasts.show('firm.checking');
    const r = await this.firm.applyVat(
      nv,
      v['company'] || me.company || me.name,
      me.name,
      me.phone,
    );
    if (r?.vat_status === 'no')
      this.err.set(r.vat_note === 'invalid' ? 'firm.err.vatInvalid' : 'firm.st.no');
    else
      this.toasts.show(
        r?.vat_status === 'ok'
          ? 'firm.vatOk'
          : r?.vat_status === 'review'
            ? 'firm.st.review'
            : 'firm.st.pending',
      );
    return true;
  }

  /** the CMR policy: a photo or PDF to the user's own Drive, shared by link */
  protected async policy(files: File[]): Promise<void> {
    const f = files[0];
    if (!f) return;
    this.uploading.set(true);
    try {
      if (!(await this.drive.accessToken())) return this.toasts.show('firm.needDrive');
      const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name),
        blob = pdf ? f : await this.photo.shrink(f),
        type = pdf ? 'application/pdf' : blob.type || 'image/jpeg',
        name =
          ('CMR insurance ' + (this.v()['company'] ?? '') + ' ' + todayIso())
            .replace(/[\\/:*?"<>|]+/g, ' ')
            .trim() + (pdf ? '.pdf' : '.jpg');
      const r = await this.drive.upload(blob, { type, kind: 'docs', name });
      await this.drive.share(r.id);
      await this.firm.insuranceFile({ url: this.drive.link(r.id), type, name });
      this.toasts.show('firm.policyAdded');
    } catch (e) {
      this.err.set(isNetworkError(e) ? 'firm.err.net' : errorCode(e));
    } finally {
      this.uploading.set(false);
    }
  }
}
