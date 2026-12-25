/* The documents of a load, the driver's side: transport order, signed CMR photos, invoice, history.
   Each flow returns what the page should show (a document), or nothing. */
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DocsStore } from '../../core/docs-store';
import { Drive } from '../../core/drive';
import { errorCode, isNetworkError } from '../../core/errors';
import { Firm } from '../../core/firm';
import { I18n } from '../../core/i18n';
import { LoadsStore, type EcmrSigs } from '../../core/loads-store';
import { APP_CONFIG } from '../../core/config';
import { Links } from '../../platform/links';
import { MeService } from '../../core/me';
import { Toasts } from '../../core/toasts';
import { todayIso } from '../../lib/dates';
import { type AnyDoc } from '../../lib/docs.model';
import { ccOf, firmReady, partyOf } from '../../lib/firm';
import { nextNo, totals, vatRule } from '../../lib/invoice';
import { ecmrDocOf, invoiceDocOf, orderDocOf } from '../../lib/load-docs';
import { type HistoryEvent } from '../../lib/load-history';
import { orderNo, tripIdOf, tripOfLoad } from '../../lib/loads';
import { type Load } from '../../lib/loads.model';
import { formatEur0 } from '../../lib/money';
import { Photos } from '../../platform/photo';
import { Dialogs } from '../../shared/dialog/dialogs';

export interface Shown {
  doc: AnyDoc;
  name: string;
}
const MAX_POD = 10;
/* where sign links point when config.js names no address */
const PUBLIC_SITE = 'https://tbtransport.online';
const DAY = 864e5;
const DEFAULT_PAY_DAYS = 30;
const ISO_DAY = 10;
const fileName = (s: string): string =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

@Injectable()
export class DocFlows {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocsStore);
  private readonly drive = inject(Drive);
  private readonly firm = inject(Firm);
  private readonly meService = inject(MeService);
  private readonly photos = inject(Photos);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  private readonly cfg = inject(APP_CONFIG);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);
  private readonly t = (k: string, p?: Record<string, string | number>): string =>
    this.i18n.t(k, p);

  async order(l: Load, logist = false): Promise<Shown | null> {
    const me = await this.me();
    if (!me || !firmReady(me)) return this.needFirm('docs.needFirmOrder');
    return {
      doc: { kind: 'order', doc: orderDocOf(l, partyOf(me), partyOf(l.other ?? {}), logist) },
      name: 'Transportauftrag ' + orderNo(l),
    };
  }

  ecmrSigs(l: Load): Promise<EcmrSigs> {
    return this.store.ecmr(l.id);
  }

  /** the page where the sender or receiver signs on their own phone */
  async ecmrLink(l: Load, role: 'sender' | 'receiver', sigs: EcmrSigs): Promise<string> {
    const t = sigs[role]?.token || (await this.store.ecmrToken(l.id, role)),
      base = (this.cfg.linkBaseUrl || this.cfg.publicBaseUrl || PUBLIC_SITE).replace(/\/$/, '');
    return base + (this.cfg.linkBaseUrl ? '/app' : '') + '/sign.html?t=' + t;
  }

  async ecmrSend(l: Load, role: 'sender' | 'receiver', url: string): Promise<void> {
    const text =
      this.t(role === 'sender' ? 'ecmr.askSender' : 'ecmr.askReceiver') +
      ' ' +
      l.from_label +
      ' → ' +
      l.to_label;
    if (!(await this.links.share('e-CMR', text, url).catch(() => true)))
      await this.links.copy(text + ' ' + url); /* cancelled counts as done */
  }

  async ecmrDoc(l: Load, sigs: EcmrSigs, logist = false): Promise<Shown | null> {
    const me = await this.me();
    if (!me) return null;
    const d = ecmrDocOf(
      l,
      partyOf(me),
      partyOf(l.other ?? {}),
      logist,
      (logist ? l.other?.vehicle : me.vehicle) ?? '',
      sigs,
    );
    return { doc: { kind: 'ecmr', doc: d }, name: 'e-CMR ' + d.no };
  }

  history(l: Load): Promise<HistoryEvent[]> {
    return this.store.history(l.id);
  }

  /** photos or PDFs of the signed CMR to the driver's own Drive, shared by link for the dispatcher */
  async pod(l: Load, files: File[]): Promise<boolean> {
    if (!files.length) return false;
    if (!(await this.drive.accessToken())) return this.say('firm.needDrive');
    this.toasts.show('docs.podSending');
    const list = [...(l.pod ?? [])] as { url: string; type: string }[],
      cmr: { id: string; type: string; name: string }[] = [];
    try {
      for (const f of files.slice(0, Math.max(0, MAX_POD - list.length))) {
        const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name),
          blob = pdf ? f : await this.photos.shrink(f),
          type = pdf ? 'application/pdf' : blob.type || 'image/jpeg',
          name =
            fileName(
              [l.load_date, 'CMR', l.from_label, '-', l.to_label, orderNo(l), list.length + 1].join(
                ' ',
              ),
            ) + (pdf ? '.pdf' : '.jpg');
        const r = await this.drive.upload(blob, { type, kind: 'cmr', name });
        await this.drive.share(r.id);
        list.push({ url: this.drive.link(r.id), type });
        cmr.push({ id: r.id, type, name });
      }
      await this.store.pod(l.id, list);
      await this.trip(l, (cur) => ({
        cmr: [...(Array.isArray(cur['cmr']) ? cur['cmr'] : []), ...cmr],
      }));
      this.toasts.show('docs.podDone');
      return true;
    } catch (e) {
      return this.say(isNetworkError(e) ? 'loads.err.net' : errorCode(e));
    }
  }

  /** the invoice: as it was made, or a new one (VAT by the two countries, number counted per year) */
  async invoice(l: Load): Promise<Shown | null> {
    if (l.inv?.doc)
      return { doc: { kind: 'invoice', doc: l.inv.doc }, name: 'Rechnung ' + l.inv.no };
    if (!l.pod?.length) return this.say('docs.podFirst').then(() => null);
    const me = await this.me(),
      bank = this.firm.bank();
    if (!me || !firmReady(me) || !bank.iban) return this.needFirm('docs.needFirmInvoice');
    const other = partyOf(l.other ?? {}),
      net = Number(l.agreed || l.price) || 0,
      rule = vatRule(ccOf(me) || 'AT', ccOf(l.other ?? {}), !!other.vat, !!bank.small);
    const td = todayIso(),
      due = new Date(Date.now() + (l.info?.pay ?? DEFAULT_PAY_DAYS) * DAY)
        .toISOString()
        .slice(0, ISO_DAY),
      counter = this.docs
        .list('_profile')
        .rows()
        ?.find((r) => r.id === 'invoice')?.data as { y?: string; n?: number } | undefined,
      nx = nextNo(counter ?? null, td);
    const typed = await this.askNo(other.company, l, net, rule, due, nx.no);
    if (typed === null) return null;
    const no = typed.trim() || nx.no,
      head = { no, date: td, due, ...totals(net, rule.rate) },
      doc = invoiceDocOf(l, head, partyOf(me), other, bank, rule.note, me.company || me.name || '');
    try {
      await this.store.invoice(l.id, { ...head, doc });
      if (no === nx.no) await this.docs.put('_profile', 'invoice', { y: nx.y, n: nx.n });
      await this.trip(l, () => ({ inv: no }));
    } catch (e) {
      return this.say(isNetworkError(e) ? 'loads.err.net' : errorCode(e)).then(() => null);
    }
    return { doc: { kind: 'invoice', doc }, name: 'Rechnung ' + no };
  }

  private askNo(
    company: string,
    l: Load,
    net: number,
    rule: { rate: number; kind: string },
    due: string,
    no: string,
  ): Promise<string | null> {
    const vat = rule.rate
      ? ' + ' + rule.rate + ' % ' + this.t('docs.vat')
      : ' · ' + this.t('docs.vatKind.' + rule.kind);
    return this.dialogs.prompt({
      title: '🧾 ' + this.t('docs.newInvoice'),
      text: [
        company,
        l.from_label + ' → ' + l.to_label,
        formatEur0(net, this.i18n.locale) + ' ' + this.t('docs.net') + vat,
        this.t('loads.payUntil') + ' ' + due.split('-').reverse().join('.'),
        '',
        this.t('docs.invoiceNo'),
      ].join('\n'),
      value: no,
      placeholder: no,
      ok: this.t('docs.makePdf'),
      cancel: this.t('common.cancel'),
    });
  }

  private async me(): Promise<ReturnType<MeService['me']>> {
    return this.meService.me() ?? (await this.meService.load().catch(() => null));
  }

  /** the firm data is missing: offer to fill it in */
  private async needFirm(why: string): Promise<null> {
    const go = await this.dialogs.confirm({
      icon: '🏢',
      title: this.t('firm.title'),
      text: this.t(why),
      ok: this.t('docs.fillFirm'),
      cancel: this.t('common.cancel'),
    });
    if (go) await this.router.navigateByUrl('/cabinet/firm');
    return null;
  }

  /** the load's logbook trip, written once and then only patched */
  private async trip(
    l: Load,
    patch: (cur: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void> {
    const id = tripIdOf(l),
      cur =
        (this.docs
          .list('fahrtenbuch')
          .rows()
          ?.find((r) => r.id === id)?.data as Record<string, unknown> | undefined) ??
        tripOfLoad(l, this.t('loads.order'));
    await this.docs
      .put('fahrtenbuch', id, { ...cur, ...patch(cur) })
      .catch(() => undefined); /* the trip can be added by hand */
  }

  private say(key: string): Promise<false> {
    return this.dialogs
      .confirm({
        title: this.t('loads.err.title'),
        text: this.t(key),
        ok: this.t('loads.ok'),
        cancel: this.t('common.cancel'),
      })
      .then(() => false);
  }
}
