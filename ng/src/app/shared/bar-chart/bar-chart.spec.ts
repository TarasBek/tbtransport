import { TestBed } from '@angular/core/testing';
import { BarChart } from './bar-chart';

test('the biggest bar is full, the others in proportion', async () => {
  const f = TestBed.createComponent(BarChart);
  f.componentRef.setInput('rows', [
    { label: 'Diesel', value: 80, text: '80 €' },
    { label: 'Parking', value: 20, text: '20 €' },
  ]);
  await f.whenStable();
  const bars = (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.bar i');
  expect(bars[0].style.transform).toBe('scaleX(1)');
  expect(bars[1].style.transform).toBe('scaleX(0.25)');
});
