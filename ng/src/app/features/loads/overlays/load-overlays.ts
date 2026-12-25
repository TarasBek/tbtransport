/* What opens over the loads screen for one load: a document, its history, the chat, the e-CMR.
   The page says what to open; this component keeps it and draws it. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LoadsStore, type EcmrSigs } from '../../../core/loads-store';
import { type HistoryEvent } from '../../../lib/load-history';
import { type Load } from '../../../lib/loads.model';
import { ChatView } from '../chat/chat-view';
import { DocFlows, type Shown } from '../doc-flows';
import { DocViewer } from '../docs/doc-viewer';
import { EcmrSheet, type Role } from '../docs/ecmr-sheet';
import { HistorySheet } from '../docs/history-sheet';
import { LoadFlows } from '../load-flows';

export type Overlay = 'order' | 'invoice' | 'history' | 'chat' | 'ecmr';

@Component({
  selector: 'tb-load-overlays',
  imports: [ChatView, DocViewer, EcmrSheet, HistorySheet],
  providers: [DocFlows],
  templateUrl: './load-overlays.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadOverlays {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocFlows);
  private readonly flows = inject(LoadFlows);
  protected readonly shown = signal<Shown | null>(null);
  protected readonly history = signal<{ events: HistoryEvent[]; route: string } | null>(null);
  protected readonly chat = signal<{ load: string; driver: string; title: string } | null>(null);
  protected readonly ecmr = signal<{
    l: Load;
    sigs: EcmrSigs;
    qr: { role: Role; url: string } | null;
  } | null>(null);

  async open(l: Load, what: Overlay): Promise<void> {
    if (what === 'order') return this.show(this.docs.order(l));
    if (what === 'invoice') return this.show(this.docs.invoice(l)).then(() => this.store.load());
    if (what === 'chat')
      return this.chat.set({
        load: l.id,
        driver: this.store.uid(),
        title: l.other?.company || l.company || l.from_label + ' → ' + l.to_label,
      });
    if (what === 'history') {
      const events = await this.docs.history(l).catch(() => null);
      if (events) return this.history.set({ events, route: l.from_label + ' → ' + l.to_label });
    } else {
      const sigs = await this.docs.ecmrSigs(l).catch(() => null);
      if (sigs) return this.ecmr.set({ l, sigs, qr: null });
    }
    await this.flows.say('loads.err.net');
  }

  async pod(l: Load, files: File[]): Promise<void> {
    if (await this.docs.pod(l, files)) await this.store.load();
  }

  protected closeChat(): void {
    this.chat.set(null);
    void this.store.load();
  }
  protected async ecmrLink(role: Role, send: boolean): Promise<void> {
    const e = this.ecmr();
    if (!e) return;
    const url = await this.docs.ecmrLink(e.l, role, e.sigs).catch(() => null);
    if (!url) return void (await this.flows.say('loads.err.net'));
    if (send) await this.docs.ecmrSend(e.l, role, url);
    else this.ecmr.set({ ...e, qr: { role, url } });
  }
  protected async ecmrOpen(): Promise<void> {
    const e = this.ecmr();
    if (!e) return;
    this.ecmr.set(null);
    await this.show(this.docs.ecmrDoc(e.l, e.sigs));
  }
  private async show(p: Promise<Shown | null>): Promise<void> {
    const s = await p;
    if (s) this.shown.set(s);
  }
}
