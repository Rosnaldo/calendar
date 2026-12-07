/**
 * Inserts the example data (teams, clients, employees, tasks) into the database
 * pointed to by DATABASE_URL. Safe to run twice: existing ids are skipped.
 *   npm run db:seed
 */
import { loadEnvConfig } from '@next/env';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema';
import mocks from '../src/initialMocks.json';
import { INITIAL_TEAMS } from '../src/utils';

loadEnvConfig(process.cwd());

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema });

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.teams)
      .values(INITIAL_TEAMS.map(({ id, name, slug }, position) => ({ id, name, slug, position })))
      .onConflictDoNothing();
    await tx.insert(schema.clients).values(mocks.INITIAL_CLIENTS).onConflictDoNothing();
    await tx.insert(schema.employees).values(mocks.INITIAL_EMPLOYEES).onConflictDoNothing();

    for (const t of mocks.INITIAL_TASKS as Array<Record<string, any>>) {
      const base = {
        id: t.id,
        teamId: t.teamId,
        clientId: t.clientId,
        date: t.date,
        startHour: t.startHour,
        duration: t.duration,
        clientNotes: t.clientNotes,
      };
      if (t.isRecurrent) {
        await tx
          .insert(schema.recurrentTasks)
          .values({ ...base, recurrenceType: t.recurrenceType, recurrenceWeekdays: t.recurrenceWeekdays })
          .onConflictDoNothing();
      } else {
        await tx.insert(schema.tasks).values(base).onConflictDoNothing();
        const employeeIds: string[] = (t.employees ?? []).map((e: { id: string }) => e.id);
        if (employeeIds.length) {
          await tx
            .insert(schema.taskEmployees)
            .values(employeeIds.map((employeeId) => ({ taskId: t.id, employeeId })))
            .onConflictDoNothing();
        }
      }
    }
  });

  console.log('Seed concluído.');
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
