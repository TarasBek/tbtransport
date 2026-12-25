import { JoinPipe } from '../../../shared/pipes/join.pipe';
/* 🔧 Car parts: what was bought, exact model / part number, where and at what km – personal or shared with a friend. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth';
import { errorCode } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { PartsStore, type Part } from '../../../core/parts-store';
import { todayIso } from '../../../lib/dates';
import { Links } from '../../../platform/links';
import { Button } from '../../../shared/button/button';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { Empty } from '../../../shared/empty/empty';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PartForm } from './part-form';
import { PART_CATS, matches, partIcon } from './part-cats';

const BASE36 = 36;

@Component({
  selector: 'tb-parts-page',
  templateUrl: './parts.page.html',
  styleUrl: './parts.page.css',
  imports: [JoinPipe, RouterLink, Chips, Button, Empty, TPipe, PartForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsPage {
  private readonly store = inject(PartsStore);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);
  private readonly email = inject(Auth).user()?.email ?? '';
  protected readonly garage = this.store.garage;
  protected readonly q = signal('');
  protected readonly cat = signal('');
  protected readonly form = signal<Part | null>(null);
  protected readonly msg = signal('');
  protected readonly cats = computed<Chip[]>(() => [
    { value: '', label: this.i18n.t('parts.all') },
    ...PART_CATS.map(([v, icon]) => ({ value: v, icon, label: this.i18n.t('parts.cat.' + v) })),
  ]);
  protected readonly list = computed(() => {
    const all = this.store.parts();
    return (
      all &&
      all.filter(
        (p) =>
          (!this.cat() || p.cat === this.cat()) &&
          matches(p, this.q(), this.i18n.t('parts.cat.' + (p.cat ?? 'other'))),
      )
    );
  });
  protected readonly icon = partIcon;
  protected readonly dmy = (d?: string): string => (d ? d.split('-').reverse().join('.') : '');
  protected readonly byOther = (p: Part): string =>
    this.garage() && p.by && p.by !== this.email ? p.by.split('@')[0] : '';

  constructor() {
    this.store.load().catch((e) => this.msg.set(errorCode(e)));
  }

  protected add(): void {
    this.form.set({ id: '', cat: this.cat() || 'other', date: todayIso() });
  }

  protected async save(p: Part): Promise<void> {
    const { id, ...d } = p;
    await this.store.save(id || 'p' + Date.now().toString(BASE36), {
      ...d,
      by: d.by ?? this.email,
    });
    this.form.set(null);
  }

  protected async remove(p: Part): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    if (
      await this.dialogs.confirm({
        icon: '🗑',
        title: t('parts.delTitle'),
        text: p.name ?? '',
        ok: t('common.delete'),
        cancel: t('common.cancel'),
        danger: true,
      })
    )
      await this.store.remove(p.id);
  }

  protected async copy(text: string): Promise<void> {
    if (await this.links.copy(text)) this.msg.set(this.i18n.t('parts.copied', { text }));
  }

  /** the shared list: create, join with a friend's code, or leave */
  protected async shared(): Promise<void> {
    try {
      if (this.garage()) await this.leaveShared();
      else await this.startShared();
    } catch (e) {
      const code = errorCode(e);
      this.msg.set(/garage_not_found/.test(code) ? this.i18n.t('parts.codeNotFound') : code);
    }
  }

  private async leaveShared(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n),
      g = this.garage();
    if (!g) return;
    const others = g.others.length
      ? t('parts.with', { list: g.others.join(', ') })
      : t('parts.noFriend');
    const leave = await this.dialogs.confirm({
      icon: '👥',
      title: t('parts.shared'),
      text: others + '\n' + t('parts.code', { code: g.code }),
      ok: t('parts.leave'),
      cancel: t('common.cancel'),
      danger: true,
    });
    if (leave) await this.store.leaveGarage();
  }

  private async startShared(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const create = await this.dialogs.confirm({
      icon: '👥',
      title: t('parts.sharedNew'),
      text: t('parts.sharedText'),
      ok: t('parts.create'),
      cancel: t('parts.haveCode'),
    });
    if (create) {
      const code = await this.store.createGarage();
      await this.dialogs.confirm({
        icon: '✓',
        title: t('parts.ready'),
        text: t('parts.code', { code }),
        ok: 'OK',
        cancel: t('common.cancel'),
      });
      return;
    }
    const code = await this.dialogs.prompt({
      icon: '🔑',
      title: t('parts.friendCode'),
      text: t('parts.friendCodeHint'),
      placeholder: 'ABC234',
      ok: t('parts.join'),
      cancel: t('common.cancel'),
    });
    if (code) await this.store.joinGarage(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }
}
