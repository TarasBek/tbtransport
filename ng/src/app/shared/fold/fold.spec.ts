import { TestBed } from '@angular/core/testing';
import { Fold } from './fold';

describe('Fold', () => {
  it('is closed at first and opens on tap', async () => {
    const f = TestBed.createComponent(Fold);
    f.componentRef.setInput('heading', 'Title');
    await f.whenStable();
    const d = (f.nativeElement as HTMLElement).querySelector('details') as HTMLDetailsElement;
    expect(d.open).toBe(false);
    expect(d.textContent).toContain('Title');
    d.open = true;
    d.dispatchEvent(new Event('toggle'));
    expect(f.componentInstance.open()).toBe(true);
  });
});
