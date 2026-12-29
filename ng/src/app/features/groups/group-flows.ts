/* The questions of «Friends on the road»: create, join, leave, remove, rename, WhatsApp, hide. Each flow asks,
   does the work through core services and says whether the page should reload. Texts as in the old app. */
import { Injectable, inject } from '@angular/core';
import { AppReport } from '../../app-report';
import { Groups, type Group } from '../../core/groups';
import { isNetworkError, errorCode } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { MyPlace } from '../../core/my-place';
import { Toasts } from '../../core/toasts';
import { codeFrom, nextOwner, type Member } from '../../lib/convoy';
import { phoneOf } from '../../lib/phone';
import { Links } from '../../platform/links';
import { Dialogs } from '../../shared/dialog/dialogs';

const NAME_MAX = 40;
const HIDE_FOREVER = 9999;
const JOIN_URL = 'https://tbtransport.online/join.html';

@Injectable()
export class GroupFlows {
  private readonly groups = inject(Groups);
  private readonly place = inject(MyPlace);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  private readonly links = inject(Links);
  private readonly reports = inject(AppReport);
  private readonly t = (k: string, p?: Record<string, string | number>): string =>
    this.i18n.t(k, p);

  /** a translation key for a failure */
  fail(e: unknown): string {
    if (/relation|schema cache|does not exist|function/i.test(errorCode(e))) return 'grp.err.db';
    return isNetworkError(e) ? 'grp.err.net' : errorCode(e);
  }

  /** → the new group's id, or null */
  async create(): Promise<string | null> {
    const n = await this.ask('grp.new.title', 'grp.new.text', this.t('grp.new.ph'));
    if (n === null) return null;
    return this.groups.create(n || this.t('grp.new.ph'), this.place.myName());
  }

  report(m: Member, g: Group | null): Promise<void> {
    return this.reports.ask(
      `member ${m.name ?? ''} (${m.user_id}), group ${g?.id ?? ''}`,
      'groups',
    );
  }

  /** «＋»: new group or a friend's code */
  addWhich(): Promise<string | null> {
    return this.dialogs.choose({
      title: this.t('grp.add'),
      cancel: this.t('common.cancel'),
      choices: [
        { value: 'new', label: this.t('grp.add.new') },
        { value: 'join', label: this.t('grp.add.join') },
      ],
    });
  }

  /** → the group's id when I am in it now */
  async join(code?: string): Promise<string | null> {
    const c = code ?? (await this.ask('grp.code.title', 'grp.code.text', 'AB12CD'));
    if (!c) return null;
    const r = await this.groups.join(codeFrom(c), this.place.myName());
    if (r && 'banned' in r) return this.say('grp.banned.title', 'grp.banned.text').then(() => null);
    if (!r) return this.say('grp.notFound.title', 'grp.notFound.text').then(() => null);
    this.toasts.show('grp.joined', { name: r.name });
    return r.id;
  }

  /** came from an invitation link: say which group and ask first */
  async joinLink(code: string): Promise<string | null> {
    const p = await this.groups.peek(code);
    if (p === null) return this.say('grp.gone.title', 'grp.gone.text').then(() => null);
    if (p?.banned) return this.say('grp.banned.title', 'grp.banned.text').then(() => null);
    if (p?.member) return p.id;
    const yes = await this.dialogs.confirm({
      title: p ? this.t('grp.link.titleName', { name: p.name }) : this.t('grp.link.title'),
      text: this.t('grp.link.text'),
      ok: this.t('grp.link.ok'),
      cancel: this.t('grp.link.no'),
    });
    return yes ? this.join(code) : null;
  }

  async leave(g: Group, members: Member[]): Promise<boolean> {
    const me = this.groups.uid(),
      next = nextOwner(members, me);
    const text = !next
      ? this.t('grp.leave.last')
      : this.t('grp.leave.text') +
        (g.owner === me ? '\n\n' + this.t('grp.leave.newOwner', { name: next.name || '—' }) : '');
    if (!(await this.danger(this.t('grp.leave.title', { name: g.name }), text, 'grp.leave.ok')))
      return false;
    await this.groups.leave(g.id);
    return true;
  }

  async remove(g: Group): Promise<boolean> {
    if (
      !(await this.danger(
        this.t('grp.del.title', { name: g.name }),
        this.t('grp.del.text'),
        'common.delete',
      ))
    )
      return false;
    if (!(await this.groups.remove(g.id))) {
      await this.say('grp.err.title', 'grp.err.db');
      return false;
    }
    this.toasts.show('grp.del.done');
    return true;
  }

  async kick(g: Group, m: Member): Promise<boolean> {
    const r = await this.dialogs.choose({
      title: this.t('grp.kick.title', { name: m.name || '—' }),
      text: this.t('grp.kick.text'),
      cancel: this.t('common.cancel'),
      choices: [
        { value: 'kick', label: this.t('grp.kick.kick') },
        { value: 'ban', label: this.t('grp.kick.ban'), danger: true },
      ],
    });
    if (!r) return false;
    await this.groups.kick(g.id, m.user_id, r === 'ban');
    this.toasts.show(r === 'ban' ? 'grp.kick.banned' : 'grp.kick.done');
    return true;
  }

  async unban(g: Group, bans: { user_id: string; name?: string | null }[]): Promise<boolean> {
    const id = await this.dialogs.choose({
      title: this.t('grp.bans.title'),
      text: this.t('grp.bans.text'),
      cancel: this.t('common.cancel'),
      choices: bans.map((b) => ({ value: b.user_id, label: b.name || '—' })),
    });
    if (!id) return false;
    await this.groups.unban(g.id, id);
    this.toasts.show('grp.bans.done');
    return true;
  }

  async rename(current: string): Promise<boolean> {
    const t = await this.dialogs.prompt({
      title: this.t('grp.nick.title'),
      text: this.t('grp.nick.text'),
      value: current,
      placeholder: this.t('grp.nick.ph'),
      ok: this.t('common.save'),
      cancel: this.t('common.cancel'),
    });
    const n = (t ?? '').trim().slice(0, NAME_MAX);
    if (!n) return false;
    await this.groups.rename(n);
    this.place.rememberName(n);
    return true;
  }

  /** my WhatsApp for my groups; an empty box removes it */
  async whatsApp(current: string): Promise<boolean> {
    for (let def = current; ;) {
      const t = await this.dialogs.prompt({
        title: this.t('grp.wa.title'),
        text: this.t('grp.wa.text'),
        value: def,
        type: 'tel',
        placeholder: '+43 660 1234567',
        ok: this.t('common.save'),
        cancel: this.t('grp.later'),
      });
      if (t === null) return false;
      const raw = t.trim(),
        n = phoneOf(raw);
      if (raw && !n) {
        def = raw;
        await this.say('grp.wa.badTitle', 'grp.wa.bad');
        continue;
      }
      await this.groups.setWhatsApp(raw ? n : null);
      return true;
    }
  }

  /** → hours to hide, or null */
  async hideFor(): Promise<number | null> {
    const h = await this.dialogs.choose({
      title: this.t('grp.hide.title'),
      text: this.t('grp.hide.text'),
      cancel: this.t('common.cancel'),
      choices: [
        { value: '1', label: this.t('grp.hide.h1') },
        { value: '12', label: this.t('grp.hide.h12') },
        { value: String(HIDE_FOREVER), label: this.t('grp.hide.forever') },
      ],
    });
    return h ? Number(h) : null;
  }

  /** everything that leaves the app (invitations, status) is in English */
  async invite(g: Group): Promise<void> {
    const title = 'Group ' + g.name + ' – TB Transport',
      text =
        'Join the group “' +
        g.name +
        '” in TB Transport, so we can see each other on the road:\n' +
        JOIN_URL +
        '#' +
        g.code +
        '\n\nOr enter the code in the app: Account → 👥 Friends on the road → ＋\n`' +
        g.code +
        '`';
    if (await this.links.share(title, text).catch(() => true))
      return; /* cancelled counts as done */
    await this.links.copy(text);
    await this.dialogs.confirm({
      title: this.t('grp.invite.title', { name: g.name }),
      text: this.t('grp.invite.copied') + '\n\n' + g.code,
      ok: 'OK',
      cancel: this.t('common.cancel'),
    });
  }

  async bgAsk(): Promise<boolean> {
    return this.dialogs.confirm({
      icon: '📡',
      title: this.t('grp.bgAsk.title'),
      text: this.t('grp.bgAsk.text'),
      ok: this.t('grp.bgAsk.ok'),
      cancel: this.t('grp.bgAsk.no'),
    });
  }

  say(title: string, text: string): Promise<boolean> {
    return this.dialogs.confirm({
      title: this.t(title),
      text: this.t(text),
      ok: this.t('grp.ok'),
      cancel: this.t('common.cancel'),
    });
  }

  private ask(title: string, text: string, placeholder: string): Promise<string | null> {
    return this.dialogs.prompt({
      title: this.t(title),
      text: this.t(text),
      placeholder,
      ok: this.t('grp.next'),
      cancel: this.t('common.cancel'),
    });
  }

  private danger(title: string, text: string, ok: string): Promise<boolean> {
    return this.dialogs.confirm({
      title,
      text,
      ok: this.t(ok),
      cancel: this.t('common.cancel'),
      danger: true,
    });
  }

  /** the background notification texts, translated */
  bgTexts(): Record<string, string> {
    const t = (k: string): string => this.i18n.t(k);
    return {
      title: t('grp.title.plain'),
      body: t('grp.bg.notifyBody'),
      stop: t('grp.bg.stop'),
      chBg: t('grp.bg.chBg'),
      chNear: t('grp.bg.chNear'),
      near: t('grp.bg.near1') + ': {name}, ~{km} km',
      nearBody: t('grp.bg.nearBody'),
    };
  }
}
