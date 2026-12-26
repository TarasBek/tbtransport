import { TestBed } from '@angular/core/testing';
import { SelectHost } from './select-host';

function makeSelect(): HTMLSelectElement {
  document.body.innerHTML = `<label><span>Period</span><select>
    <option value="" hidden>▾</option><option value="all">All</option>
    <optgroup label="Months"><option value="11">11</option><option value="12">12</option></optgroup>
    </select></label>`;
  const box = document.querySelector('select') as HTMLSelectElement;
  box.value = 'all';
  return box;
}

test('a tap shows the options in the panel; the choice goes back as «change»', async () => {
  const box = makeSelect();
  const f = TestBed.createComponent(SelectHost);
  const el = f.nativeElement as HTMLElement;
  const changed = vi.fn();
  box.addEventListener('change', () => changed(box.value));

  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  box.dispatchEvent(down);
  expect(down.defaultPrevented).toBe(true);
  box.click();
  await f.whenStable();
  expect(el.querySelector('h3')?.textContent).toBe('Period');
  expect(el.querySelectorAll('.group').length).toBe(1);
  const options = [...el.querySelectorAll<HTMLButtonElement>('[role=option]')];
  expect(options.map((o) => o.textContent?.trim())).toEqual(['All✓', '11', '12']);

  options[2].click();
  await f.whenStable();
  expect(changed).toHaveBeenCalledExactlyOnceWith('12');
  expect(el.querySelector('[role=option]')).toBeNull();
});

test('the same option again only closes; a disabled select stays closed', async () => {
  const box = makeSelect();
  const f = TestBed.createComponent(SelectHost);
  const el = f.nativeElement as HTMLElement;
  const changed = vi.fn();
  box.addEventListener('change', changed);
  box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await f.whenStable();
  el.querySelector<HTMLButtonElement>('[aria-selected=true]')?.click();
  await f.whenStable();
  expect(changed).not.toHaveBeenCalled();

  box.disabled = true;
  box.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await f.whenStable();
  expect(el.querySelector('[role=option]')).toBeNull();
});
