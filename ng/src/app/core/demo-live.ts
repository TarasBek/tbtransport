/* 🧪 The demo has no server: a signal is an event in the page (tests send it as «another phone»). */
import { Injectable } from '@angular/core';
import { type Observable, fromEvent, map } from 'rxjs';
import { Live } from './live';

const EVENT = 'tb-demo-ping';

@Injectable()
export class DemoLive extends Live {
  override async ping(): Promise<void> {
    window.dispatchEvent(new Event(EVENT));
  }
  protected override signals(): Observable<void> {
    return fromEvent(window, EVENT).pipe(map(() => undefined));
  }
}
