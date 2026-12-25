import { TestBed } from '@angular/core/testing';
import { ListRow } from './list-row';

test('a row shows its parts and the map link', async () => {
  const f = TestBed.createComponent(ListRow);
  f.componentRef.setInput('heading', 'Diesel · OMV');
  f.componentRef.setInput('amount', '84,50 €');
  f.componentRef.setInput('link', 'https://maps.example/x');
  f.componentRef.setInput('linkLabel', 'map');
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.amount')?.textContent).toBe('84,50 €');
  expect(el.querySelector('a')?.getAttribute('href')).toBe('https://maps.example/x');
  expect(el.querySelector('.badge')).toBeNull();
});
