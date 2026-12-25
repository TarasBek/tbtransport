import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { DemoAuth, DemoDocs, DemoStatusStore } from '../../core/demo';
import { Auth } from '../../core/auth';
import { Cities } from '../../core/cities';
import { Routing } from '../../core/routing';
import { DocsStore } from '../../core/docs-store';
import { MeService } from '../../core/me';
import { StatusStore } from '../../core/status-store';
import { Dialogs } from '../../shared/dialog/dialogs';
import { StatusPage } from './status.page';

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const press = (el: HTMLElement, text: string): void =>
  Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
    .find((b) => b.textContent?.includes(text))
    ?.click();

async function open(): Promise<{
  el: HTMLElement;
  stable: () => Promise<void>;
  store: StatusStore;
}> {
  TestBed.configureTestingModule({
    providers: [
      { provide: Auth, useClass: DemoAuth },
      { provide: Routing, useValue: { locate: async () => null, line: async () => null } },
      { provide: Cities, useValue: { list: signal([]), load: async () => undefined } },
      { provide: StatusStore, useClass: DemoStatusStore },
      { provide: DocsStore, useClass: DemoDocs },
      { provide: MeService, useValue: { me: signal(null), load: async () => null } },
    ],
  });
  const f = TestBed.createComponent(StatusPage);
  await settle();
  await f.whenStable();
  return {
    el: f.nativeElement as HTMLElement,
    stable: () => f.whenStable(),
    store: TestBed.inject(StatusStore),
  };
}

test('busy without the extra-load answer is not saved; with it, it is', async () => {
  const { el, stable, store } = await open();
  press(el, 'status.light.busy');
  await stable();
  press(el, 'status.save.button');
  await settle();
  await stable();
  expect(el.querySelector('.msg')?.textContent).toContain('status.save.addl');
  expect(store.state()?.status).toBe('free');
  press(el, 'status.addl.no');
  press(el, 'status.save.button');
  await settle();
  await stable();
  expect(store.state()).toMatchObject({ status: 'busy', addl: 'no' });
});

test('«unloaded» asks and makes the driver free', async () => {
  const { el, stable, store } = await open();
  press(el, 'status.unload.button');
  await settle();
  expect(TestBed.inject(Dialogs).current()?.title).toBe('status.unload.title');
  TestBed.inject(Dialogs).current()?.answer(true);
  await settle();
  await stable();
  expect(store.state()).toMatchObject({ status: 'free', currentLocation: 'Wien, AT' });
});
