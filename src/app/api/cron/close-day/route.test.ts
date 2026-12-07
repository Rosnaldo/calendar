/**
 * @jest-environment node
 */
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('@/src/server/closeDay', () => ({
  closeDay: jest.fn(async (date: string) => ({
    date,
    closedNow: true,
    historyTasks: 0,
    deletedTasks: 0,
    deletedRoster: false,
  })),
}));

import { closeDay } from '@/src/server/closeDay';
import { GET } from './route';

const env = process.env as Record<string, string | undefined>;
const call = (auth?: string) =>
  GET(new Request('http://localhost/api/cron/close-day', { headers: auth ? { authorization: auth } : {} }));

beforeEach(() => {
  jest.mocked(closeDay).mockClear();
  env.CRON_SECRET = 's3cret';
});
afterAll(() => delete env.CRON_SECRET);

it('rejects calls without the cron secret', async () => {
  expect((await call()).status).toBe(401);
  expect((await call('Bearer wrong')).status).toBe(401);
  expect(closeDay).not.toHaveBeenCalled();
});

it('closes the day right before today, in the business time zone', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-08T02:00:00Z'), doNotFake: ['nextTick', 'setImmediate'] });
  try {
    const res = await call('Bearer s3cret');
    expect(res.status).toBe(200);
    // 02:00 UTC on the 8th is still the 7th in São Paulo, so yesterday is the 6th.
    expect(closeDay).toHaveBeenCalledWith('2026-12-06');
  } finally {
    jest.useRealTimers();
  }
});
