/* 🚀 What the app does once someone is signed in (the old app shell did the same): take over changes moved from
   the old address, an invite link, the language on the profile, notifications, group links, the weekly copy,
   friends' positions and new versions of the website. Timers and listeners live as long as the app. */
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AppPush } from './app-push';
import { Backup } from './core/backup';
import { DocsQueue } from './core/docs-queue';
import { DocsStore } from './core/docs-store';
import { I18n, LANGS, type Lang } from './core/i18n';
import { KEYS } from './core/storage';
import { MeService } from './core/me';
import { MyPlace } from './core/my-place';
import { OfflineDb, type QueueOp } from './core/offline-db';
import { SiteVersion } from './core/site-version';
import { AppIdeas, AppNews } from './app-news';
import { Background, loadLiveTexts } from './core/background';
import { LoadsStore } from './core/loads-store';
import { type Load } from './lib/loads.model';
import { joinCodeOf, refOf } from './lib/app-links';
import { AppLinks } from './platform/app-links';

const WEB_JOIN = 'tb_join';
const REF = 'tb_ref';
const REF_DONE = 'tb_ref_done';
const QUEUE_IN = 'tb_q_in';
const LANG_KEY = KEYS.lang;
/** how long a code from the website waits for the app */
const JOIN_MS = 1_800_000;
const PLACE_EVERY_MS = 300_000;
/** the profile list loads once: wait for it at most 5 s */
const WAIT_TRIES = 50;
const WAIT_MS = 100;
const LATER = { push: 5000, place: 8000, backup: 9000, visible: 4000 };

@Injectable({ providedIn: 'root' })
export class AppStart {
  private readonly router = inject(Router);
  private readonly me = inject(MeService);
  private readonly offline = inject(OfflineDb);
  private readonly queue = inject(DocsQueue);
  private readonly docs = inject(DocsStore);
  private readonly i18n = inject(I18n);
  private readonly push = inject(AppPush);
  private readonly links = inject(AppLinks);
  private readonly place = inject(MyPlace);
  private readonly backup = inject(Backup);
  private readonly version = inject(SiteVersion);
  private readonly news = inject(AppNews);
  private readonly ideas = inject(AppIdeas);
  private readonly bg = inject(Background);
  private readonly loads = inject(LoadsStore);
  private started = '';

  /** before sign-in: an invite code in the address is kept for later; new versions are checked */
  boot(): void {
    const r = refOf(location.search);
    if (r) localStorage.setItem(REF, r);
    void this.version.check();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void this.version.check();
    });
  }

  /** once per signed-in user */
  signedIn(uid: string, logist: () => boolean): void {
    if (this.started === uid) return;
    this.started = uid;
    void this.takeQueue(uid);
    void this.joinLinks();
    void this.push.start();
    void this.ideas.start(uid);
    void this.me.load().then(
      () => this.afterMe(),
      () => null,
    );
    setTimeout(
      () =>
        void this.whatsNew(logist())
          .then(() => this.push.setup())
          .catch(() => undefined),
      LATER.push,
    ); /* why: ask after the screen is there, one question after another */
    setTimeout(() => void this.place.send(false).catch(() => null), LATER.place);
    setTimeout(() => (logist() ? undefined : void this.keepLoadLive()), LATER.place);
    setInterval(() => void this.place.send(false).catch(() => null), PLACE_EVERY_MS);
    const copy = () => (logist() ? undefined : void this.backup.auto());
    setTimeout(
      copy,
      LATER.backup,
    ); /* why: the weekly copy waits until the app has settled (as the old app) */
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      setTimeout(() => void this.place.send(false).catch(() => null), LATER.visible);
      setTimeout(copy, LATER.visible);
    });
  }

  /** a load still in the vehicle after a restart: the dispatcher keeps seeing the driver (as the old app) */
  private async keepLoadLive(): Promise<void> {
    if (!this.bg.available || (await this.bg.runs().catch(() => true))) return;
    const mine = await this.loads.rpc<Load[]>('tb_loads_mine').catch(() => []);
    if ((mine ?? []).some((l) => !l.own && l.status === 'loaded'))
      await this.bg
        .start(
          loadLiveTexts((k) => this.i18n.t(k)),
          true,
        )
        .catch(() => undefined);
  }

  /** «what's new», not on the logists' page or the e-mail link page */
  private whatsNew(logist: boolean): Promise<void> {
    return /^\/(view|reset)/.test(this.router.url) ? Promise.resolve() : this.news.show(logist);
  }

  /** changes not sent yet that came from the old address (handoff) join the queue */
  private async takeQueue(uid: string): Promise<void> {
    const j = localStorage.getItem(QUEUE_IN);
    if (!j) return;
    localStorage.removeItem(QUEUE_IN);
    try {
      const ops = ((JSON.parse(j) as Record<string, QueueOp[]>)[uid] ?? []).filter((op) =>
        /^(put|del|status)$/.test(op?.t ?? ''),
      );
      if (ops.length) await this.offline.update(uid, (q) => [...q, ...ops]);
      await this.queue.flush();
    } catch {
      /* a broken copy: nothing to take */
    }
  }

  private async afterMe(): Promise<void> {
    const r = localStorage.getItem(REF);
    if (r && !localStorage.getItem(REF_DONE) && (await this.me.refSet(r)))
      localStorage.setItem(REF_DONE, '1');
    await this.syncLang();
  }

  /** notifications are written in the profile's language: the profile follows the language chosen here */
  private async syncLang(): Promise<void> {
    const rows = this.docs.list('_profile').rows;
    for (let i = 0; i < WAIT_TRIES && rows() === null; i++)
      await new Promise((res) => setTimeout(res, WAIT_MS)); /* why: the list loads once */
    const me = (rows()?.find((x) => x.id === 'me')?.data ?? {}) as { lang?: string };
    /* a new phone without a chosen language takes the profile's one (as the old app) */
    if (
      me.lang &&
      !localStorage.getItem(LANG_KEY) &&
      LANGS.some((l) => l[0] === me.lang) &&
      me.lang !== this.i18n.lang
    )
      return this.i18n.setLang(me.lang as Lang);
    if (me.lang !== this.i18n.lang)
      await this.docs.put('_profile', 'me', { ...me, lang: this.i18n.lang });
  }

  /** a group invite: a link that opened the app, or a code kept by the website's join page */
  private async joinLinks(): Promise<void> {
    const go = (code: string) =>
      void this.router.navigate(['/groups'], { queryParams: { join: code } });
    try {
      const w = JSON.parse(localStorage.getItem(WEB_JOIN) ?? 'null') as {
        c: string;
        t: number;
      } | null;
      localStorage.removeItem(WEB_JOIN);
      if (w?.c && Date.now() - w.t < JOIN_MS) go(w.c);
    } catch {
      localStorage.removeItem(WEB_JOIN); /* a broken note */
    }
    await this.links
      .listen((u) => {
        const c = joinCodeOf(u);
        if (c) go(c);
      })
      .catch(() => undefined);
  }
}
