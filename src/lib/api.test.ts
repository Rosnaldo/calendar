import { apiSend } from './api';
import { loggedInAgain, useSession } from './session';

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

it('waits for a new login when the session expires, then repeats the saves', async () => {
  let session = false;
  const fetchMock = jest.fn(async () => (session ? reply(200, { id: 'c1' }) : reply(401, { error: 'x' })));
  global.fetch = fetchMock as unknown as typeof fetch;

  const saves = Promise.all([
    apiSend('POST', '/api/clients', { name: 'Ana' }),
    apiSend('POST', '/api/employees', { name: 'Bia' }),
  ]);
  await new Promise((r) => setTimeout(r, 10));
  expect(useSession.getState().expired).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);

  session = true;
  loggedInAgain();
  await expect(saves).resolves.toEqual([{ id: 'c1' }, { id: 'c1' }]);
  expect(useSession.getState().expired).toBe(false);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(fetchMock).toHaveBeenLastCalledWith('/api/employees', expect.objectContaining({ body: '{"name":"Bia"}' }));
});
