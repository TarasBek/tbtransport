import { validVignettes } from './vignettes';

test('only valid vignettes, the longest per country, soonest end first', () => {
  const rows = [
    { vigC: 'AT', vigT: 'd10', vigFrom: '2026-12-20', vigTo: '2026-12-29' },
    { vigC: 'AT', vigT: 'y', vigFrom: '2026-12-01', vigTo: '2028-01-31' },
    { vigC: 'CZ', vigT: 'd10', vigFrom: '2026-12-01', vigTo: '2026-12-10' },
    { vigC: 'SK', vigT: 'd30', vigFrom: '2026-12-20', vigTo: '2027-01-18' },
  ];
  expect(validVignettes(rows, '2026-12-25').map((v) => [v.cc, v.daysLeft])).toEqual([
    ['SK', 24],
    ['AT', 402],
  ]);
});
