import { JoinPipe } from '../../../shared/pipes/join.pipe';
/* 👤 Profile: name, phone, van (seen by partners on loads), password, signing out, deleting the account. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Account } from '../../../core/account';
import { Auth } from '../../../core/auth';
import { errorCode } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { MeService } from '../../../core/me';
import { phoneOf } from '../../../lib/phone';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { BlockedCard } from './blocked-card';
import { PeopleCard } from './people-card';

type Msg = { key: string; params?: Record<string, string>; ok?: boolean } | null;
const MIN_PASSWORD = 6;

@Component({
  selector: 'tb-profile-page',
  templateUrl: './profile.page.html',
  styleUrls: ['../home/cabinet.page.css', './profile.page.css'],
  imports: [JoinPipe, RouterLink, Card, Field, Button, TPipe, PeopleCard, BlockedCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  private readonly meService = inject(MeService);
  private readonly account = inject(Account);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  protected readonly user = inject(Auth).user;
  protected readonly me = this.meService.me;
  protected readonly logist = computed(() => this.me()?.role === 'logist');
  protected readonly name = linkedSignal(() => this.me()?.name ?? '');
  protected readonly phone = linkedSignal(() => (this.me()?.phone ? '+' + this.me()?.phone : ''));
  protected readonly vehicle = linkedSignal(() => this.me()?.vehicle ?? '');
  protected readonly sign = signal<{ google: boolean; password: boolean } | null>(null);
  protected readonly busy = signal(false);
  protected readonly msg = signal<Msg>(null);
  protected readonly pwOpen = signal(false);
  protected readonly pw1 = signal('');
  protected readonly pw2 = signal('');
  protected readonly pwMsg = signal<Msg>(null);

  constructor() {
    this.meService.load().catch(() => null);
    void this.account.providers().then((p) => this.sign.set(p));
  }

  protected async save(): Promise<void> {
    const name = this.name().trim(),
      phone = phoneOf(this.phone());
    if (!name) return this.msg.set({ key: 'profile.needName' });
    if (!phone) return this.msg.set({ key: 'profile.badPhone' });
    this.busy.set(true);
    try {
      await this.meService.save({
        name,
        phone,
        vehicle: this.vehicle().trim(),
        company: this.me()?.company ?? '',
      });
      this.msg.set({ key: 'expenses.msg.saved', ok: true });
    } catch (e) {
      this.msg.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    } finally {
      this.busy.set(false);
    }
  }

  protected async setPassword(): Promise<void> {
    if (this.pw1().length < MIN_PASSWORD) return this.pwMsg.set({ key: 'profile.pwShort' });
    if (this.pw1() !== this.pw2()) return this.pwMsg.set({ key: 'profile.pwDiffer' });
    try {
      await this.account.setPassword(this.pw1());
      this.pw1.set('');
      this.pw2.set('');
      this.pwMsg.set({ key: 'profile.pwSaved', ok: true });
    } catch (e) {
      this.pwMsg.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    }
  }

  protected async signOut(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    if (
      await this.dialogs.confirm({
        icon: '🚪',
        title: t('profile.outTitle'),
        text: t('profile.outText'),
        ok: t('profile.out'),
        cancel: t('common.cancel'),
        danger: true,
      })
    ) {
      await this.account.signOut();
      location.reload();
    }
  }

  /** asked twice: once to agree, once with the e-mail typed in */
  protected async deleteAccount(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n),
      mail = (this.user()?.email ?? '').toLowerCase();
    if (
      !(await this.dialogs.confirm({
        icon: '🗑',
        title: t('profile.delTitle'),
        text: t('profile.delText'),
        ok: t('profile.delGo'),
        cancel: t('common.cancel'),
        danger: true,
      }))
    )
      return;
    const typed = await this.dialogs.prompt({
      icon: '⚠️',
      title: t('profile.delConfirm'),
      text: t('profile.delType'),
      placeholder: mail,
      ok: t('profile.delForever'),
      cancel: t('common.cancel'),
      danger: true,
    });
    if (typed === null) return;
    if (mail && typed.trim().toLowerCase() !== mail)
      return this.msg.set({ key: 'profile.delMismatch' });
    try {
      await this.account.deleteForever();
      location.reload();
    } catch (e) {
      this.msg.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    }
  }
}
