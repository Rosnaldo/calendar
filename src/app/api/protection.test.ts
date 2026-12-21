/**
 * @jest-environment node
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// Nobody is logged in, and the database only records that it was reached.
const dbUsed = jest.fn();
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('@/src/server/auth', () => ({ readSession: async () => null }));
jest.mock('@/src/db', () => ({
  db: new Proxy({}, { get: (_t, prop) => { dbUsed(prop); throw new Error('db used'); } }),
}));

/** Routes with their own access check. */
const OTHERS = ['auth/[...all]/route.ts', 'cron/close-day/route.ts'];

const routes = (readdirSync(__dirname, { recursive: true }) as string[]).filter((f) => f.endsWith('route.ts'));

async function call(route: string, isMethod: (m: string) => boolean) {
  const handlers = Object.entries(await import(join(__dirname, route))).filter(([m]) => isMethod(m));
  expect(handlers.length).toBeGreaterThan(0);
  return Promise.all(
    handlers.map(async ([method, handler]) => {
      const req = new Request('http://localhost/api/x', { method, ...(method === 'GET' ? {} : { body: '{}' }) });
      const ctx = { params: Promise.resolve({ id: 'x', date: '2026-07-01' }) };
      return (await (handler as (...a: unknown[]) => Promise<Response>)(req, ctx)).status;
    }),
  );
}

beforeEach(() => {
  dbUsed.mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('finds the API routes', () => {
  expect(routes).toEqual(expect.arrayContaining([...OTHERS, 'clients/route.ts', 'clients/[id]/route.ts']));
});

describe.each(routes.filter((r) => !OTHERS.includes(r)))('%s', (route) => {
  it('refuses visitors in every method that changes data', async () => {
    const statuses = await call(route, (m) => /^(POST|PUT|PATCH|DELETE)$/.test(m));
    expect(new Set(statuses)).toEqual(new Set([401]));
    expect(dbUsed).not.toHaveBeenCalled();
  });

  it('lets visitors read', async () => {
    await call(route, (m) => m === 'GET');
    expect(dbUsed).toHaveBeenCalled();
  });
});
