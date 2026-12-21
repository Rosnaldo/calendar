/**
 * @jest-environment node
 */
import { ownOrigins } from './origin';

it('uses the address the browser used, not the one the server listens on', () => {
  const request = new Request('http://0.0.0.0:3000/api/auth/sign-in/email', { headers: { host: 'localhost:3000' } });
  expect(ownOrigins(request)).toEqual(['http://localhost:3000']);
});

it('trusts nothing without a request or host', () => {
  expect(ownOrigins()).toEqual([]);
  expect(ownOrigins(new Request('http://0.0.0.0:3000'))).toEqual([]);
});
