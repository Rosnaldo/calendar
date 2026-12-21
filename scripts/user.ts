/**
 * Manages who can log in with Google (other Google accounts are refused).
 *   npm run user -- list                                 (same table as the Neon Auth dashboard)
 *   npm run user -- create ana@gmail.com "Ana Souza"     (the e-mail of the Google account)
 *   npm run user -- remove ana@gmail.com                 (also ends the user's sessions)
 *
 * Uses DATABASE_URL from .env.local / .env. For another database, set it in the
 * command: DATABASE_URL="postgres://..." npm run user -- list
 */
import { loadEnvConfig } from '@next/env';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { z } from 'zod';
import { account, session, user } from '../src/db/schema';

// Development mode, so a leftover .env.production.local is never used by accident.
loadEnvConfig(process.cwd(), true);

async function main() {
  const [command, rawEmail, name] = process.argv.slice(2);
  if (!['list', 'create', 'remove'].includes(command)) {
    throw new Error('Uso: npm run user -- list | create <email> "<nome>" | remove <email>');
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  console.log(`Banco: ${new URL(url).host}`);

  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client);
  try {
    if (command === 'list') {
      const users = await db.select({ email: user.email, name: user.name }).from(user).orderBy(user.email);
      if (users.length) console.table(users);
      else console.log('Nenhum usuário.');
      return;
    }

    // Better Auth looks e-mails up in lower case.
    const email = z.email('E-mail inválido').parse(rawEmail?.trim().toLowerCase());
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));

    if (command === 'create') {
      if (!name?.trim()) throw new Error('Informe o nome: npm run user -- create <email> "<nome>"');
      if (existing) throw new Error(`Já existe um usuário com o e-mail ${email}`);
      // emailVerified: required to link the Google account on the first login.
      await db.insert(user).values({ email, name: name.trim(), emailVerified: true });
      console.log(`Usuário ${email} criado. O acesso é pela conta Google desse e-mail.`);
      return;
    }

    if (!existing) throw new Error(`Usuário ${email} não encontrado`);
    await db.transaction(async (tx) => {
      await tx.delete(session).where(eq(session.userId, existing.id));
      await tx.delete(account).where(eq(account.userId, existing.id));
      await tx.delete(user).where(eq(user.id, existing.id));
    });
    console.log(`Usuário ${email} removido.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof z.ZodError ? err.issues[0].message : err instanceof Error ? err.message : err);
  process.exit(1);
});
