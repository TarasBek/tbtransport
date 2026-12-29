import { reportText } from './app-report';

describe('report', () => {
  it('tells the owner the reason and whom it is about', () => {
    expect(reportText('spam', 'load 12, XY')).toBe('🚩 Report: spam – load 12, XY');
  });
});
