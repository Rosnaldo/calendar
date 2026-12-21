import 'server-only';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth/minimal';
import { db } from '../db';
import { ownOrigins } from '../lib/origin';
import { MIN_PASSWORD_LENGTH } from '../lib/password';
import { account, rateLimit, session, user, verification } from '../db/schema';

function createAuth() {
  return betterAuth({
    // Secret and URL come from BETTER_AUTH_SECRET and BETTER_AUTH_URL.
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user, session, account, verification, rateLimit },
    }),
    trustedOrigins: ownOrigins,
    // No public sign-up: accounts are created with `npm run user`.
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: MIN_PASSWORD_LENGTH },
    // Active in production only. In the database because serverless instances
    // do not share memory.
    rateLimit: { storage: 'database' },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Created on first use, so `next build` works without the auth variables. */
export const getAuth = () => (instance ??= createAuth());

/**
 * Session for Server Components. They cannot set cookies, so the session is not
 * renewed here; the browser's own session request does that (Providers.tsx).
 */
export const readSession = (headers: Headers) =>
  getAuth().api.getSession({ headers, query: { disableRefresh: true } });
