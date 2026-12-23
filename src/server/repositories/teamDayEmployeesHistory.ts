import 'server-only';
import { and, asc, eq, gte, inArray, lte, sql, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { teamDayEmployeesHistory as history, teams } from '../../db/schema';
import type { TeamDayEmployeesHistory } from '../../types';
import { HttpError, notFound } from '../http';
import type * as v from '../validation';
import { assertMonthsClosed } from './closedMonths';

const WHAT = 'Histórico de escala não pode ser alterado';

type Roster = TeamDayEmployeesHistory['teams'];
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Closed days with at least one employee; teams that had nobody are left out. */
async function list(q: z.output<typeof v.dateRangeQuery>): Promise<TeamDayEmployeesHistory[]> {
  const conds: SQL[] = [];
  if (q.date) conds.push(eq(history.date, q.date));
  if (q.from) conds.push(gte(history.date, q.from));
  if (q.to) conds.push(lte(history.date, q.to));

  const rows = await db
    .select({
      date: history.date,
      // A team deleted since then is identified by its id.
      slug: sql<string>`coalesce(${teams.slug}, ${history.teamId})`,
      id: history.employeeId,
      name: history.name,
      email: history.email,
      phone: history.phone,
    })
    .from(history)
    .leftJoin(teams, eq(teams.id, history.teamId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(history.date), asc(teams.position), asc(history.teamId), asc(history.position));

  const result: TeamDayEmployeesHistory[] = [];
  for (const { date, slug, id, name, email, phone } of rows) {
    let day = result.at(-1);
    if (!day || day.date !== date) result.push((day = { date, teams: [] }));
    let team = day.teams.at(-1);
    if (!team || team.slug !== slug) day.teams.push((team = { slug, employees: [] }));
    team.employees.push({ id, name, ...(email ? { email } : {}), ...(phone ? { phone } : {}) });
  }
  return result;
}

const notFoundForDate = () => notFound('Histórico de escala não encontrado para essa data');

async function get(date: string): Promise<TeamDayEmployeesHistory> {
  const [day] = await list({ date });
  if (!day) throw notFoundForDate();
  return day;
}

/** The day just saved, which has no rows when every team was empty. */
const saved = async (date: string): Promise<TeamDayEmployeesHistory> => (await list({ date }))[0] ?? { date, teams: [] };

/** Team ids in the order of `roster`; a slug without a team is kept as is (see `list`). */
async function teamIdsOf(tx: Tx, roster: Roster): Promise<string[]> {
  if (!roster.length) return [];
  const rows = await tx
    .select({ id: teams.id, slug: teams.slug })
    .from(teams)
    .where(inArray(teams.slug, roster.map((t) => t.slug)));
  const ids = new Map(rows.map((r) => [r.slug, r.id]));
  return roster.map((t) => ids.get(t.slug) ?? t.slug);
}

/** One row per employee, with a copy of their data as it is now. */
const rowsOf = (date: string, roster: Roster, teamIds: string[]): (typeof history.$inferInsert)[] =>
  roster.flatMap((t, i) =>
    t.employees.map(({ id, name, email, phone }, position) => ({
      date,
      teamId: teamIds[i],
      employeeId: id,
      position,
      name,
      email,
      phone,
    })),
  );

/** Records the roster of a day being closed; what is already recorded is kept. */
export async function recordDay(tx: Tx, { date, teams: roster }: TeamDayEmployeesHistory) {
  const rows = rowsOf(date, roster, await teamIdsOf(tx, roster));
  if (rows.length) await tx.insert(history).values(rows).onConflictDoNothing();
}

/** Creates or replaces the teams listed, leaving other teams of the day untouched. */
async function writeTeams(tx: Tx, date: string, roster: Roster) {
  const teamIds = await teamIdsOf(tx, roster);
  if (!teamIds.length) return;
  await tx.delete(history).where(and(eq(history.date, date), inArray(history.teamId, teamIds)));
  const rows = rowsOf(date, roster, teamIds);
  if (rows.length) await tx.insert(history).values(rows);
}

export const teamDayEmployeesHistoryRepo = {
  list,
  get,

  create: async ({ date, teams: roster }: z.output<typeof v.teamDayEmployeesHistoryCreate>) => {
    await db.transaction(async (tx) => {
      await assertMonthsClosed(tx, [date], WHAT);
      const existing = await tx.select({ date: history.date }).from(history).where(eq(history.date, date)).limit(1);
      if (existing.length) {
        throw new HttpError(409, 'Já existe histórico de escala para essa data; use PUT ou PATCH');
      }
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  /** PUT: the day ends up with exactly the teams listed. */
  replace: async (date: string, roster: Roster) => {
    await db.transaction(async (tx) => {
      await assertMonthsClosed(tx, [date], WHAT);
      await tx.delete(history).where(eq(history.date, date));
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  /** PATCH: only the teams listed change. */
  merge: async (date: string, roster: Roster) => {
    await db.transaction(async (tx) => {
      await assertMonthsClosed(tx, [date], WHAT);
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  remove: async (date: string) => {
    const deleted = await db.delete(history).where(eq(history.date, date)).returning({ date: history.date });
    if (!deleted.length) throw notFoundForDate();
  },
};
