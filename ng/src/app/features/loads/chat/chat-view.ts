/* 💬 The chat of one load over the screen: messages, quick answers, the text box. Messages typed without signal
   wait on the phone (marked ⏳) and go out by themselves. Refreshes every few seconds while open. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AppBlock } from '../../../app-block';
import { AppReport } from '../../../app-report';
import { ChatStore, type ChatMsg, type QueuedMsg } from '../../../core/chat';
import { errorCode } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { Toasts } from '../../../core/toasts';
import { BackButton } from '../../../platform/back-button';
import { TPipe } from '../../../shared/pipes/t.pipe';

const PULL_MS = 6000;
const AFTER_ONLINE_MS = 1500;
const QUICK = {
  logist: ['chat.q.when', 'chat.q.cmr', 'chat.q.thanks'],
  driver: ['chat.q.here', 'chat.q.late', 'chat.q.loaded', 'chat.q.unloaded', 'chat.q.thanks'],
};

@Component({
  selector: 'tb-chat-view',
  imports: [TPipe],
  templateUrl: './chat-view.html',
  styleUrl: './chat-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatView {
  readonly load = input.required<string>();
  readonly driver = input.required<string>();
  readonly title = input.required<string>();
  readonly logist = input(false);
  readonly closed = output<void>();
  private readonly chat = inject(ChatStore);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  private readonly reports = inject(AppReport);
  private readonly blocks = inject(AppBlock);
  private readonly list = viewChild<ElementRef<HTMLDivElement>>('list');
  private readonly msgs = signal<ChatMsg[]>([]);
  private readonly waiting = signal<QueuedMsg[]>([]);
  protected readonly text = signal('');
  protected readonly quick = computed(() => (this.logist() ? QUICK.logist : QUICK.driver));
  protected readonly all = computed(() => [
    ...this.msgs().map((m) => ({ ...m, wait: false })),
    ...this.waiting().map((w) => ({ id: w.id, me: true, txt: w.txt, at: w.at, wait: true })),
  ]);

  constructor() {
    const back = inject(BackButton).onBack(() => (this.closed.emit(), true));
    const t = setInterval(() => void (document.hidden ? undefined : this.pull()), PULL_MS);
    const online = (): void =>
      void setTimeout(() => void this.chat.flush().then(() => this.pull()), AFTER_ONLINE_MS);
    window.addEventListener('online', online);
    inject(DestroyRef).onDestroy(() => {
      back();
      clearInterval(t);
      window.removeEventListener('online', online);
    });
    /* the newest message stays in view */
    effect(() => {
      this.all();
      const el = this.list()?.nativeElement;
      if (el) queueMicrotask(() => (el.scrollTop = el.scrollHeight));
    });
    queueMicrotask(() => void this.chat.flush().then(() => this.pull()));
  }

  protected when(at: string): string {
    return new Date(at).toLocaleString(this.i18n.locale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private async pull(): Promise<void> {
    this.waiting.set(this.chat.waiting(this.load(), this.driver()));
    const m = await this.chat
      .messages(this.load(), this.driver())
      .catch(() => null); /* no signal: keep what is shown */
    if (m && JSON.stringify(m.map((x) => x.id)) !== JSON.stringify(this.msgs().map((x) => x.id)))
      this.msgs.set(m);
  }

  protected async send(raw: string): Promise<void> {
    const t = raw.trim();
    if (!t) return;
    this.text.set('');
    const p = this.chat.send(this.load(), this.driver(), t);
    this.waiting.set(this.chat.waiting(this.load(), this.driver()));
    try {
      if ((await p) === 'waiting') this.toasts.show('chat.offline');
    } catch (e) {
      this.toasts.show('chat.refused', { code: errorCode(e) });
    }
    await this.pull();
  }
  protected report(): Promise<void> {
    return this.reports.ask(
      `chat of load ${this.load()}, driver ${this.driver()}, with ${this.title()}`,
      'chat',
    );
  }
  /** the database knows from the load who the other side is; the driver only matters for a dispatcher */
  protected async block(): Promise<void> {
    if (await this.blocks.ask(this.title(), this.load(), this.driver())) this.closed.emit();
  }
  protected quickSend(key: string): Promise<void> {
    return this.send(this.i18n.t(key));
  }
}
