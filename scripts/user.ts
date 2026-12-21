/**
 * Manages the accounts that can log in (there is no public sign-up).
 *   npm run user -- list
 *   npm run user -- create ana@exemplo.com "Ana Souza"
 *   npm run user -- password ana@exemplo.com     (also ends the user's sessions)
 *   npm run user -- remove ana@exemplo.com
 *
 * Uses DATABASE_URL from .env.local / .env. For another database, set it in the
 * command: DATABASE_URL="postgres://..." npm run user -- list
 */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { loadEnvConfig } from '@next/env';
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { z } from 'zod';
import { account, session, user } from '../src/db/schema';
import { MIN_PASSWORD_LENGTH } from '../src/lib/password';

// Development mode, so a leftover .env.production.local is never used by accident.
loadEnvConfig(process.cwd(), true);

const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres`)
  .max(128, 'A senha deve ter no máximo 128 caracteres');

/** Reads the password without showing it (or from stdin when piped). */
function askPassword(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  const silent = new Writable({ write: (_chunk, _enc, done) => done() });
  const rl = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
  return new Promise((resolve, reject) => {
    let answered = false;
    rl.once('line', (line) => {
      answered = true;
      rl.close();
      process.stdout.write('\n');
      resolve(line);
    });
    rl.once('close', () => {
      if (!answered) reject(new Error('Cancelado'));
    });
  });
}

/** Asks for the new password twice (once when piped, where there are no typos). */
async function newPasswordHash() {
  const password = passwordSchema.parse(await askPassword(`Senha (mínimo ${MIN_PASSWORD_LENGTH} caracteres): `));
  if (process.stdin.isTTY && (await askPassword('Confirme a senha: ')) !== password) {
    throw new Error('As senhas não coincidem. Nada foi alterado.');
  }
  return hashPassword(password);
}

async function main() {
  const [command, rawEmail, name] = process.argv.slice(2);
  if (!['list', 'create', 'password', 'remove'].includes(command)) {
    throw new Error('Uso: npm run user -- list | create <email> "<nome>" | password <email> | remove <email>');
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
      const password = await newPasswordHash();
      const id = crypto.randomUUID();
      await db.transaction(async (tx) => {
        await tx.insert(user).values({ id, email, name: name.trim(), emailVerified: true });
        await tx
          .insert(account)
          .values({ id: crypto.randomUUID(), userId: id, accountId: id, providerId: 'credential', password });
      });
      console.log(`Usuário ${email} criado.`);
      return;
    }

    if (!existing) throw new Error(`Usuário ${email} não encontrado`);
    if (command === 'password') {
      const password = await newPasswordHash();
      await db.transaction(async (tx) => {
        await tx
          .update(account)
          .set({ password })
          .where(and(eq(account.userId, existing.id), eq(account.providerId, 'credential')));
        await tx.delete(session).where(eq(session.userId, existing.id));
      });
      console.log(`Senha de ${email} alterada.`);
    } else {
      await db.transaction(async (tx) => {
        await tx.delete(session).where(eq(session.userId, existing.id));
        await tx.delete(account).where(eq(account.userId, existing.id));
        await tx.delete(user).where(eq(user.id, existing.id));
      });
      console.log(`Usuário ${email} removido.`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof z.ZodError ? err.issues[0].message : err instanceof Error ? err.message : err);
  process.exit(1);
});
