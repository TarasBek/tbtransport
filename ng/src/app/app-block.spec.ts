import { blockError } from './app-block';

describe('block', () => {
  it('says that an agreed trip has to be finished first', () => {
    expect(blockError('running_load')).toBe('blk.running');
    expect(blockError('gone')).toBe('loads.err.other');
  });
});
