/**
 * @jest-environment node
 */
const readSession = jest.fn();
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('./auth', () => ({ readSession }));

import { requireLogin } from './requireLogin';

const request = new Request('http://localhost/api/clients/c1', { method: 'DELETE' });
const ctx = { params: Promise.resolve({ id: 'c1' }) };
const handler = jest.fn(async (_req: Request, _ctx: typeof ctx) => new Response(null, { status: 204 }));

beforeEach(() => handler.mockClear());

it('answers 401 and does not run the handler without a session', async () => {
  readSession.mockResolvedValue(null);
  expect((await requireLogin(handler)(request, ctx)).status).toBe(401);
  expect(handler).not.toHaveBeenCalled();
});

it('runs the handler with its arguments when logged in', async () => {
  readSession.mockResolvedValue({ user: { id: 'u1' } });
  expect((await requireLogin(handler)(request, ctx)).status).toBe(204);
  expect(handler).toHaveBeenCalledWith(request, ctx);
});

it('does not let the request through when the session check fails', async () => {
  jest.spyOn(console, 'error').mockImplementationOnce(() => {});
  readSession.mockRejectedValue(new Error('db down'));
  expect((await requireLogin(handler)(request, ctx)).status).toBe(500);
  expect(handler).not.toHaveBeenCalled();
});
