/* 🔔 The dispatcher's loads live: reads them again the moment a driver changes something, and keeps which loads
   changed since they were last looked at. */
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Live, userTopic } from '../../../core/live';
import { LoadsStore } from '../../../core/loads-store';
import { LogistStore } from '../../../core/logist-store';
import { Seen, type SeenMarks } from '../../../core/seen';
import { changedParts, loadParts } from '../../../lib/changes';

@Injectable()
export class LgMarks {
  private readonly store = inject(LogistStore);
  private readonly seenStore = inject(Seen);
  private readonly uid = inject(LoadsStore).uid();
  private readonly key = 'lg_' + this.uid;
  private readonly before = signal<SeenMarks>(this.seenStore.read(this.key) ?? {});
  private readonly now = computed<SeenMarks>(() =>
    Object.fromEntries((this.store.data()?.mine ?? []).map((l) => [l.id, loadParts(l)])),
  );
  /** load → its changed parts (only loads with changes) */
  readonly changed = computed<ReadonlyMap<string, string[]>>(
    () =>
      new Map(
        Object.entries(this.now())
          .map(([id, m]): [string, string[]] => [id, changedParts(this.before()[id], m)])
          .filter(([, parts]) => parts.length),
      ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(
      inject(Live).listen([userTopic(this.uid)], () => void this.store.load()),
    );
    /* a load seen for the first time (just posted) starts without marks */
    effect(() => {
      const now = this.now(),
        before = this.before();
      if (Object.keys(now).some((id) => !(id in before))) this.save({ ...now, ...before });
    });
  }

  /** looked at: one load, or all of them */
  seen(id?: string): void {
    const now = this.now();
    if (!id) this.save(now);
    else if (now[id]) this.save({ ...this.before(), [id]: now[id] });
  }

  private save(m: SeenMarks): void {
    this.before.set(m);
    this.seenStore.write(this.key, m);
  }
}
