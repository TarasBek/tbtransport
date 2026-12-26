/* 📬 Ideas from users (owner only): mark done, delete, copy the open ones for Claude. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n';
import { Owner } from '../../core/owner';
import { ideasText } from '../../lib/owner';
import { type Idea } from '../../lib/owner.model';
import { Links } from '../../platform/links';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { TPipe } from '../../shared/pipes/t.pipe';

const PAGES: Record<string, string> = {
  status: 'nav.status',
  fahrtenbuch: 'nav.trips',
  ausgaben: 'nav.expenses',
  planer: 'nav.planner',
};

@Component({
  selector: 'tb-owner-ideas',
  imports: [RouterLink, Button, Card, TPipe],
  templateUrl: './ideas.page.html',
  styleUrl: './owner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdeasPage {
  private readonly owner = inject(Owner);
  private readonly i18n = inject(I18n);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  protected readonly list = signal<Idea[] | null>(null);
  protected readonly err = signal('');
  protected readonly msg = signal('');
  protected readonly open = computed(() => (this.list() ?? []).filter((x) => !x.done));
  protected readonly done = computed(() => (this.list() ?? []).filter((x) => x.done));

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.list.set(await this.owner.ideas());
    } catch {
      this.err.set('own.fail');
    }
  }

  protected when(iso: string): string {
    return new Date(iso).toLocaleString(this.i18n.locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  protected page(p: string): string {
    return PAGES[p] ? this.i18n.t(PAGES[p]) : p;
  }

  protected async copy(): Promise<void> {
    const txt = ideasText(
      this.i18n.t('own.ideasHead'),
      this.open(),
      (s) => this.when(s),
      (p) => this.page(p),
    );
    if (await this.links.copy(txt)) this.msg.set('own.copied');
    else
      await this.dialogs.prompt({
        title: this.i18n.t('own.copyHand'),
        placeholder: '',
        value: txt,
        ok: 'OK',
        cancel: this.i18n.t('upd.close'),
      });
  }

  protected async flip(x: Idea): Promise<void> {
    try {
      await this.owner.setDone(x.id, !x.done);
      this.list.update((L) => (L ?? []).map((y) => (y.id === x.id ? { ...y, done: !x.done } : y)));
    } catch {
      this.msg.set('own.fail');
    }
  }

  protected async remove(x: Idea): Promise<void> {
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: this.i18n.t('own.delIdea'),
      ok: this.i18n.t('common.delete'),
      cancel: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      await this.owner.removeIdea(x.id);
      this.list.update((L) => (L ?? []).filter((y) => y.id !== x.id));
    } catch {
      this.msg.set('own.fail');
    }
  }
}
