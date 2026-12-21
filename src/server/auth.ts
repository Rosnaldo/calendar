import 'server-only';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth/minimal';
import { db } from '../db';
import { ownOrigins } from '../lib/origin';
import { account, rateLimit, session, user, verification } from '../db/schema';

function createAuth() {
  return betterAuth({
    // The secret comes from BETTER_AUTH_SECRET. The URL is part of the address
    // Google returns to, which must be one of those registered there. In
    // production without BETTER_AUTH_URL, it is the address of each request.
    baseURL: process.env.BETTER_AUTH_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000'),
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user, session, account, verification, rateLimit },
    }),
    // The neon_auth tables have uuid ids, made by the database.
    advanced: { database: { generateId: 'uuid' } },
    // Users added in the Neon Auth dashboard have emailVerified false, and by
    // default Better Auth then refuses to link their Google account
    // (account_not_linked). Safe to allow: nobody can sign up, only admins create
    // users. Deprecated in Better Auth: before upgrading past 1.7, mark those
    // users verified instead (see scripts/user.ts).
    account: { accountLinking: { requireLocalEmailVerified: false } },
    trustedOrigins: ownOrigins,
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        // Only people authorized with `npm run user` get in: their Google
        // account is matched by e-mail on the first login.
        disableSignUp: true,
        // Lets someone refused choose another of their accounts.
        prompt: 'select_account',
      },
    },
    onAPIError: { errorURL: '/login' },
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
