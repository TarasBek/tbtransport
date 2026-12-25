import { TestBed } from '@angular/core/testing';
import { Icon } from './icon';

test('an icon draws its path', async () => {
  const f = TestBed.createComponent(Icon);
  f.componentRef.setInput('name', 'truck');
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).querySelector('path')?.getAttribute('d')).toContain(
    'M3 6h11',
  );
});
