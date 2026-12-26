import { buildOfTag } from './updates';

describe('update check', () => {
  it('reads the build number from the release tag', () => {
    expect(buildOfTag('v1.57')).toBe(57);
    expect(buildOfTag('')).toBe(0);
    expect(buildOfTag('nightly')).toBe(0);
  });
});
