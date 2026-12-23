import 'server-only';
import { and, asc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { employees, teamDayEmployees, teams } from '../../db/schema';
import type { TeamDayEmployees } from '../../types';
import { HttpError, notFound } from '../http';
import type * as v from '../validation';
import { assertMonthsOpen } from './closedMonths';

const WHAT = 'Escala não pode ser alterada';

type Roster = z.output<typeof v.teamDayEmployeesUpdate>['teams'];
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Days with at least one employee scheduled; teams without employees are left out. */
async function list(q: z.output<typeof v.dateRangeQuery>): Promise<TeamDayEmployees[]> {
  const conds: SQL[] = [];
  if (q.date) conds.push(eq(teamDayEmployees.date, q.date));
  if (q.from) conds.push(gte(teamDayEmployees.date, q.from));
  if (q.to) conds.push(lte(teamDayEmployees.date, q.to));

  const rows = await db
    .select({
      date: teamDayEmployees.date,
      slug: teams.slug,
      id: employees.id,
      name: employees.name,
      email: employees.email,
      phone: employees.phone,
    })
    .from(teamDayEmployees)
    .innerJoin(teams, eq(teams.id, teamDayEmployees.teamId))
    .innerJoin(employees, eq(employees.id, teamDayEmployees.employeeId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(teamDayEmployees.date), asc(teams.position), asc(teams.slug), asc(teamDayEmployees.position));

  const result: TeamDayEmployees[] = [];
  for (const { date, slug, id, name, email, phone } of rows) {
    let day = result.at(-1);
    if (!day || day.date !== date) result.push((day = { date, teams: [] }));
    let team = day.teams.at(-1);
    if (!team || team.slug !== slug) day.teams.push((team = { slug, employees: [] }));
    team.employees.push({ id, name, ...(email ? { email } : {}), ...(phone ? { phone } : {}) });
  }
  return result;
}

async function get(date: string): Promise<TeamDayEmployees> {
  const [day] = await list({ date });
  if (!day) throw notFound('Escala não encontrada para essa data');
  return day;
}

/** The day just saved, which has no rows when every team was left empty. */
const saved = async (date: string): Promise<TeamDayEmployees> => (await list({ date }))[0] ?? { date, teams: [] };

async function teamIdsBySlug(tx: Tx, roster: Roster): Promise<Map<string, string>> {
  const slugs = roster.map((t) => t.slug);
  if (!slugs.length) return new Map();
  const rows = await tx.select({ id: teams.id, slug: teams.slug }).from(teams).where(inArray(teams.slug, slugs));
  const map = new Map(rows.map((r) => [r.slug, r.id]));
  const missing = slugs.filter((s) => !map.has(s));
  if (missing.length) throw new HttpError(400, `Equipe não encontrada: ${missing.join(', ')}`);
  return map;
}

/** Creates or replaces the roster of each team listed, leaving other teams of the day untouched. */
async function writeTeams(tx: Tx, date: string, roster: Roster) {
  const ids = await teamIdsBySlug(tx, roster);
  const teamIds = roster.map((t) => ids.get(t.slug)!);
  if (!teamIds.length) return;

  // Clear every listed team first so an employee can move between two of them.
  await tx
    .delete(teamDayEmployees)
    .where(and(eq(teamDayEmployees.date, date), inArray(teamDayEmployees.teamId, teamIds)));

  const rows = roster.flatMap((t) =>
    t.employees.map((e, position) => ({ date, teamId: ids.get(t.slug)!, employeeId: e.id, position })),
  );
  if (rows.length) await tx.insert(teamDayEmployees).values(rows);
}

/** Deletes the roster of a date. */
export const deleteDay = (tx: Tx, date: string) =>
  tx.delete(teamDayEmployees).where(eq(teamDayEmployees.date, date)).returning({ date: teamDayEmployees.date });

const dayExists = async (tx: Tx, date: string) =>
  (await tx.select({ date: teamDayEmployees.date }).from(teamDayEmployees).where(eq(teamDayEmployees.date, date)).limit(1))
    .length > 0;

export const teamDayEmployeesRepo = {
  list,
  get,

  create: async ({ date, teams: roster }: z.output<typeof v.teamDayEmployeesCreate>) => {
    await db.transaction(async (tx) => {
      await assertMonthsOpen(tx, [date], WHAT);
      if (await dayExists(tx, date)) {
        throw new HttpError(409, 'Já existe escala para essa data; use PUT ou PATCH');
      }
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  /** PUT: the day ends up with exactly the teams listed. */
  replace: async (date: string, roster: Roster) => {
    await db.transaction(async (tx) => {
      await assertMonthsOpen(tx, [date], WHAT);
      await deleteDay(tx, date);
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  /** PATCH: only the teams listed change. */
  upsert: async (date: string, roster: Roster) => {
    await db.transaction(async (tx) => {
      await assertMonthsOpen(tx, [date], WHAT);
      await writeTeams(tx, date, roster);
    });
    return saved(date);
  },

  remove: async (date: string) => {
    const deleted = await db.transaction(async (tx) => {
      await assertMonthsOpen(tx, [date], WHAT);
      return deleteDay(tx, date);
    });
    if (!deleted.length) throw notFound('Escala não encontrada para essa data');
  },
};
