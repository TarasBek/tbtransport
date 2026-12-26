import { mailLinkOf, joinCodeOf, oauthOf, pushGo, refOf, shouldReload } from './app-links';

describe('start addresses and notifications', () => {
  it('reads invite codes like the old app', () => {
    expect(joinCodeOf('tbtransport://join/7fxy2a')).toBe('7FXY2A');
    expect(joinCodeOf('https://tarasbek.github.io/tbtransport/join.html#7FXY2A')).toBe('7FXY2A');
    expect(joinCodeOf('https://x/join.html#7FXY2AB')).toBe('');
    expect(joinCodeOf(null)).toBe('');
  });
  it('reads a sign-in and an invite link', () => {
    expect(oauthOf('#access_token=a&refresh_token=b&type=signup')).toEqual({
      access_token: 'a',
      refresh_token: 'b',
    });
    expect(oauthOf('#/status')).toBeNull();
    expect(refOf('?ref=1a2b3c4d')).toBe('1a2b3c4d');
    expect(refOf('?ref=xyz')).toBe('');
  });
  it('leads a tapped notification to the right screen', () => {
    expect(pushGo({ kind: 'feedback' })).toEqual({ route: '/cabinet/inbox' });
    expect(pushGo({ kind: 'load', what: 'counter' })).toEqual({ route: '/loads', view: 'board' });
    expect(pushGo({ kind: 'load', what: 'msg' })).toEqual({ route: '/loads', view: 'mine' });
    expect(pushGo({ kind: 'load', what: 'firm' })).toEqual({ route: '/cabinet/firms' });
    expect(pushGo({ kind: 'update', version: '58' })).toEqual({ update: 58 });
    expect(pushGo({})).toBeNull();
  });
  it('reloads once for a new version', () => {
    expect(shouldReload('aaa', 'bbb', null)).toBe(true);
    expect(shouldReload('aaa', 'bbb', 'bbb')).toBe(false);
    expect(shouldReload('aaa', 'aaa', null)).toBe(false);
    expect(shouldReload('dev', 'bbb', null)).toBe(false);
  });
});

test('an e-mail link: a new password (tokens), a confirmation (code) or an error', () => {
  const r = mailLinkOf('#access_token=a&refresh_token=r&type=recovery');
  expect(r).toEqual({
    tokens: { access_token: 'a', refresh_token: 'r' },
    code: '',
    recovery: true,
    error: '',
  });
  expect(mailLinkOf('?code=c1')).toMatchObject({ code: 'c1', recovery: false, tokens: null });
  expect(mailLinkOf('?error_description=expired#type=recovery')).toMatchObject({
    error: 'expired',
    recovery: true,
  });
  expect(mailLinkOf(null)).toMatchObject({ code: '', tokens: null, error: '' });
});
