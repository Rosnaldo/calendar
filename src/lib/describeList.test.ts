import { describeDates } from './describeList';

it('sorts, removes repeats and shortens long lists', () => {
  expect(describeDates(['2026-07-02', '2026-07-01', '2026-07-02'])).toBe('01/07/2026, 02/07/2026');
  expect(describeDates(['2026-07-04', '2026-07-01', '2026-07-02', '2026-07-03'])).toBe(
    '01/07/2026, 02/07/2026, 03/07/2026 e mais 1',
  );
});
