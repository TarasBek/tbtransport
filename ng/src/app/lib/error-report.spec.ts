import { deviceOf, errorsText, pageOf, reportOf } from './error-report';

describe('errors for the owner', () => {
  it('keeps the message and the place, cuts what the user typed', () => {
    const e = new Error('Cannot save anna@firm.at 436601234567');
    e.stack = 'Error: x\n    at save (https://a.b/main.js?v=1:2:3)\n    at run (main.js:9:1)';
    const r = reportOf(e, '#/expenses?edit=7');
    expect(r?.msg).toBe('Cannot save <e-mail> #');
    expect(r?.page).toBe('/expenses');
    expect(r?.stack).toContain('at save (https://a.b/main.js');
    expect(r?.stack).not.toContain('Error: x');
    expect(
      reportOf({ code: '22P02', message: 'invalid input for numeric: "my text"' }, '')?.msg,
    ).toBe('22P02 invalid input for numeric: "…"');
  });

  it('leaves out refusals on purpose and noise', () => {
    expect(reportOf({ code: 'P0001', message: 'taken' }, '')).toBeNull();
    expect(reportOf(new Error('ResizeObserver loop limit exceeded'), '')).toBeNull();
    expect(reportOf(null, '')).toBeNull();
  });

  it('ids leave the address of the screen', () => {
    expect(pageOf('#/loads/3f2a1b4c-1111-2222-3333-444455556666/docs')).toBe('/loads/<id>/docs');
    expect(pageOf('#/view/ABC123XY')).toBe('/view/<id>');
    expect(pageOf('')).toBe('/');
  });

  it('names the device', () => {
    expect(deviceOf('Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) Chrome/130.0.1')).toBe(
      'Android 14 · app · Chrome 130',
    );
    expect(deviceOf('')).toBe('');
  });

  it('one text for Claude', () => {
    const t = errorsText('Errors:', [
      {
        sig: 'a',
        msg: 'boom',
        page: '/trips',
        stack: 'at x',
        n: 3,
        first_at: '',
        last_at: '2026-12-27T10:00:00Z',
        ver: 'abc',
        device: 'Mac',
        who: ['a@b'],
      },
    ]);
    expect(t).toContain(
      '1) boom\n   /trips · 3× · 1 users · 2026-12-27T10:00 · abc · Mac\n   at x',
    );
    expect(t).not.toContain('a@b');
  });
});
