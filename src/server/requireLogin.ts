import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { readSession } from './auth';
import { handle, HttpError } from './http';

/**
 * Protects one API method: without a login it answers 401 and the handler does
 * not run. Routes are public unless wrapped.
 *   export const DELETE = requireLogin(clientRoutes.item.DELETE);
 */
export function requireLogin<A extends unknown[]>(handler: (req: Request, ...args: A) => Promise<Response>) {
  return handle(async (req: Request, ...args: A) => {
    if (!(await readSession(req.headers))) throw new HttpError(401, 'Entre na sua conta para continuar');
    return handler(req, ...args);
  });
}

/**
 * Protects one page: sends visitors to /login. Call it first in a server
 * component `page.tsx`. It only hides the screen; protect the page's API too.
 *   await requirePageLogin();
 */
export async function requirePageLogin() {
  if (!(await readSession(await headers()))) redirect('/login');
}
