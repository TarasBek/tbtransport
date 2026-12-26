/* 👥 «Friends on the road»: groups of friends, everyone's last point on the map. My point is sent while this screen
   is open (and in the background on Android, if switched on). The page holds the state; flows ask questions. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Background } from '../../core/background';
import { Groups, type GroupView } from '../../core/groups';
import { I18n } from '../../core/i18n';
import { MyPlace } from '../../core/my-place';
import { StatusStore } from '../../core/status-store';
import { Toasts } from '../../core/toasts';
import { type LatLng } from '../../lib/km';
import { Device } from '../../platform/device';
import { Links } from '../../platform/links';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Chips, type Chip } from '../../shared/chips/chips';
import { TPipe } from '../../shared/pipes/t.pipe';
import { BgCard } from './bg-card/bg-card';
import { GroupFlows } from './group-flows';
import { PinMap, type Pin } from '../../shared/pin-map/pin-map';
import { initial } from '../../lib/convoy';
import { rowsOf } from './group-rows';
import { MemberCard } from './member-card/member-card';
import { MemberList } from './member-list/member-list';

const APK_URL = 'https://github.com/TarasBek/tbtransport/releases/latest/download/TB-Transport.apk';
const TICK_MS = 60_000;
const PLUS = '+';

@Component({
  selector: 'tb-groups-page',
  imports: [RouterLink, Button, Card, Chips, TPipe, PinMap, MemberList, MemberCard, BgCard],
  providers: [GroupFlows],
  templateUrl: './groups.page.html',
  styleUrl: './groups.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupsPage {
  /** ?join=CODE from an invitation link */
  readonly join = input<string>();
  private readonly groups = inject(Groups);
  protected readonly place = inject(MyPlace);
  protected readonly bg = inject(Background);
  protected readonly flows = inject(GroupFlows);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  private readonly links = inject(Links);
  protected readonly native = inject(Device).native;
  protected readonly view = signal<GroupView | null>(null);
  protected readonly me = signal<LatLng | null>(null);
  protected readonly selected = signal<string | null>(null);
  protected readonly msg = signal('');
  protected readonly hidden = signal(this.place.hidden());
  protected readonly bgOn = signal(false);
  protected readonly every = signal(this.place.every());
  protected readonly nearKm = signal(this.place.nearKm());
  private stopListen: (() => void) | null = null;

  protected readonly uid = computed(() => (this.view() ? this.groups.uid() : ''));
  protected readonly rows = computed(() => {
    const v = this.view();
    return v ? rowsOf(v, this.uid(), this.me()) : [];
  });
  protected readonly chips = computed<Chip[]>(() => [
    ...(this.view()?.groups ?? []).map((g) => ({ value: g.id, label: g.name })),
    { value: PLUS, label: '＋' },
  ]);
  protected readonly modeChips = computed<Chip[]>(() => [
    { value: 'stand', label: '🅿️ ' + this.i18n.t('grp.stand') },
    { value: 'road', label: '🚐 ' + this.i18n.t('grp.road') },
  ]);
  protected readonly boss = computed(() => this.view()?.cur?.owner === this.uid());
  /** members with a fresh point, as map pins */
  protected readonly pins = computed<Pin[]>(() =>
    this.rows().flatMap((r) =>
      r.l
        ? [
            {
              id: r.m.user_id,
              at: [r.l.lat, r.l.lng],
              kind: 'person',
              text: (r.m.name ?? '').split(' ')[0],
              initial: initial(r.m.name),
              cls: r.open ? 'open' : r.mine ? 'me' : r.old ? 'old' : '',
            },
          ]
        : [],
    ),
  );
  protected readonly mine = computed(() => this.rows().find((r) => r.mine));
  protected readonly picked = computed(() =>
    this.rows().find((r) => r.m.user_id === this.selected()),
  );

  constructor() {
    inject(StatusStore)
      .load()
      .catch(() => undefined); /* only for my name; the e-mail is the fallback */
    void this.start();
    const tick = setInterval(() => void this.sendAndReload(false), TICK_MS);
    const awake = (): void => void (document.hidden ? undefined : this.sendAndReload(false));
    document.addEventListener('visibilitychange', awake);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', awake);
      this.stopListen?.();
    });
  }

  private async start(): Promise<void> {
    this.bgOn.set(await this.bg.on());
    const code = this.join();
    if (code) await this.run(async () => this.reload(await this.flows.joinLink(code)));
    else await this.reload(null);
    await this.sendAndReload(false);
  }

  /** fresh data for the chosen group (or the given one) */
  protected async reload(id: string | null = this.view()?.cur?.id ?? null): Promise<void> {
    try {
      this.hidden.set(this.place.hidden());
      const v = await this.groups.load(id, this.hidden());
      this.view.set(v);
      this.listen(v.cur?.id ?? null);
    } catch (e) {
      this.msg.set(this.flows.fail(e));
      this.view.update(
        (v) =>
          v ?? {
            groups: [],
            cur: null,
            members: [],
            bans: [],
            wa: null,
            locs: new Map(),
            blind: false,
          },
      );
    }
  }

  private async sendAndReload(force: boolean): Promise<void> {
    const p = await this.place.send(force).catch(() => null); /* no GPS: the list still works */
    if (p) this.me.set(p);
    if (p || force) await this.reload();
  }

  private listen(id: string | null): void {
    this.stopListen?.();
    this.stopListen = id ? this.groups.listen(id, () => void this.reload()) : null;
  }

  /** runs a flow; a failure becomes the message line */
  protected async run(f: () => Promise<unknown>): Promise<void> {
    this.msg.set('');
    try {
      await f();
    } catch (e) {
      this.msg.set(this.flows.fail(e));
    }
  }

  protected pickGroup(id: string): void {
    if (id === PLUS) void this.run(() => this.plus());
    else void this.reload(id);
    this.selected.set(null);
  }

  protected async plus(): Promise<void> {
    const which = await this.flows.addWhich();
    if (which === 'new') await this.create();
    if (which === 'join') await this.joinCode();
  }

  protected create(): Promise<void> {
    return this.run(async () => this.afterJoin(await this.flows.create(), true));
  }
  protected joinCode(): Promise<void> {
    return this.run(async () => this.afterJoin(await this.flows.join(), false));
  }

  private async afterJoin(id: string | null, isNew: boolean): Promise<void> {
    if (!id) return;
    await this.reload(id);
    await this.sendAndReload(true);
    const cur = this.view()?.cur;
    if (isNew && cur) await this.flows.invite(cur);
    if (this.bg.available && !this.bgOn() && !this.hidden()) await this.offerBg();
  }

  protected leave(): Promise<void> {
    return this.run(async () => {
      const v = this.view();
      if (v?.cur && (await this.flows.leave(v.cur, v.members))) await this.afterLeft();
    });
  }
  protected remove(): Promise<void> {
    return this.run(async () => {
      const cur = this.view()?.cur;
      if (cur && (await this.flows.remove(cur))) await this.afterLeft();
    });
  }

  /** no groups left: nobody to share with */
  private async afterLeft(): Promise<void> {
    this.selected.set(null);
    await this.reload(null);
    if (this.view()?.groups.length) return;
    if (this.bgOn()) await this.bg.stop();
    this.bgOn.set(false);
    await this.place.forget();
  }

  protected kick(id: string): Promise<void> {
    return this.run(async () => {
      const v = this.view(),
        m = v?.members.find((x) => x.user_id === id);
      if (v?.cur && m && (await this.flows.kick(v.cur, m))) await this.reload();
    });
  }
  protected unban(): Promise<void> {
    return this.run(async () => {
      const v = this.view();
      if (v?.cur && (await this.flows.unban(v.cur, v.bans))) await this.reload();
    });
  }
  protected rename(): Promise<void> {
    return this.run(async () => {
      if (await this.flows.rename(this.mine()?.m.name ?? '')) await this.done();
    });
  }
  protected whatsApp(): Promise<void> {
    const mine = this.view()?.wa?.get(this.uid());
    return this.run(async () => {
      if (await this.flows.whatsApp(mine ? '+' + mine : '')) await this.done();
    });
  }
  protected invite(): Promise<void> {
    const cur = this.view()?.cur;
    return this.run(async () => cur && this.flows.invite(cur));
  }

  protected mode(kind: string): Promise<void> {
    return this.run(async () => {
      const p = await this.place.send(true).catch(() => null);
      if (!p) return this.msg.set('grp.err.gps');
      this.me.set(p);
      await this.place.mode(kind === 'road' ? 'road' : 'stand');
      await this.reload();
    });
  }

  protected hide(): Promise<void> {
    return this.run(async () => {
      const h = await this.flows.hideFor();
      if (!h) return;
      await this.place.hide(h);
      await this.reload();
    });
  }
  protected show(): Promise<void> {
    return this.run(async () => {
      await this.place.show();
      await this.sendAndReload(true);
    });
  }

  protected async switchBg(on: boolean): Promise<void> {
    if (on === this.bgOn()) return;
    if (on) await this.offerBg();
    else await this.run(async () => (await this.bg.stop(), this.bgOn.set(false)));
  }

  private async offerBg(): Promise<void> {
    if (!(await this.flows.bgAsk())) return;
    await this.run(async () => {
      await this.bg.start(this.flows.bgTexts());
      this.bgOn.set(true);
      this.toasts.show('grp.bg.started');
    });
  }

  protected async setEvery(o: { every: number; km: number }): Promise<void> {
    await this.place.setEvery(o.every, o.km);
    this.every.set(o.every);
    this.nearKm.set(o.km);
    this.toasts.show('grp.saved');
  }

  protected chat(phone: string): void {
    this.links.open('https://wa.me/' + phone);
  }
  protected install(): void {
    this.links.open(APK_URL);
  }

  private async done(): Promise<void> {
    this.toasts.show('grp.saved');
    await this.reload();
  }
}
