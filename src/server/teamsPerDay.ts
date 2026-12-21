import 'server-only';
import { and, asc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../db';
import { employees, teamDayEmployees, teamDays, teams } from '../db/schema';
import type { TeamsPerDay } from '../types';
import { dateParam, handle, HttpError, notFound, parseBody, parseQuery, type DateContext } from './http';
import * as v from './validation';

type Roster = z.output<typeof v.teamsPerDayUpdate>['teams'];
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function dateConds(col: typeof teamDays.date | typeof teamDayEmployees.date, q: z.output<typeof v.dateRangeQuery>) {
  const conds: SQL[] = [];
  if (q.date) conds.push(eq(col, q.date));
  if (q.from) conds.push(gte(col, q.from));
  if (q.to) conds.push(lte(col, q.to));
  return conds.length ? and(...conds) : undefined;
}

async function list(q: z.output<typeof v.dateRangeQuery>): Promise<TeamsPerDay[]> {
  const [days, members] = await Promise.all([
    db
      .select({ date: teamDays.date, teamId: teamDays.teamId, slug: teams.slug })
      .from(teamDays)
      .innerJoin(teams, eq(teams.id, teamDays.teamId))
      .where(dateConds(teamDays.date, q))
      .orderBy(asc(teamDays.date), asc(teams.position)),
    db
      .select({
        date: teamDayEmployees.date,
        teamId: teamDayEmployees.teamId,
        id: employees.id,
        name: employees.name,
        email: employees.email,
        phone: employees.phone,
      })
      .from(teamDayEmployees)
      .innerJoin(employees, eq(employees.id, teamDayEmployees.employeeId))
      .where(dateConds(teamDayEmployees.date, q))
      .orderBy(asc(teamDayEmployees.position)),
  ]);

  const result: TeamsPerDay[] = [];
  const byKey = new Map<string, TeamsPerDay['teams'][number]>();
  for (const d of days) {
    let entry = result.at(-1);
    if (!entry || entry.date !== d.date) {
      entry = { date: d.date, teams: [] };
      result.push(entry);
    }
    const team = { slug: d.slug, employees: [] };
    entry.teams.push(team);
    byKey.set(`${d.date}|${d.teamId}`, team);
  }
  for (const { date, teamId, id, name, email, phone } of members) {
    byKey.get(`${date}|${teamId}`)?.employees.push({
      id,
      name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    });
  }
  return result;
}

async function get(date: string): Promise<TeamsPerDay> {
  const [day] = await list({ date });
  if (!day) throw notFound('Escala não encontrada para essa data');
  return day;
}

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

  await tx
    .insert(teamDays)
    .values(teamIds.map((teamId) => ({ date, teamId })))
    .onConflictDoUpdate({ target: [teamDays.date, teamDays.teamId], set: { updatedAt: new Date() } });

  // Clear every listed team first so an employee can move between two of them.
  await tx
    .delete(teamDayEmployees)
    .where(and(eq(teamDayEmployees.date, date), inArray(teamDayEmployees.teamId, teamIds)));

  const rows = roster.flatMap((t) =>
    t.employees.map((e, position) => ({ date, teamId: ids.get(t.slug)!, employeeId: e.id, position })),
  );
  if (rows.length) await tx.insert(teamDayEmployees).values(rows);
}

/** Deletes the roster of a date: its employees, then its teams. */
export async function deleteDay(tx: Tx, date: string) {
  await tx.delete(teamDayEmployees).where(eq(teamDayEmployees.date, date));
  return tx.delete(teamDays).where(eq(teamDays.date, date)).returning({ date: teamDays.date });
}

const dayExists = async (tx: Tx, date: string) =>
  (await tx.select({ date: teamDays.date }).from(teamDays).where(eq(teamDays.date, date)).limit(1)).length > 0;

export const teamsPerDayRepo = {
  list,
  get,

  create: async ({ date, teams: roster }: z.output<typeof v.teamsPerDayCreate>) => {
    await db.transaction(async (tx) => {
      if (await dayExists(tx, date)) {
        throw new HttpError(409, 'Já existe escala para essa data; use PUT ou PATCH');
      }
      await writeTeams(tx, date, roster);
    });
    return roster.length ? get(date) : { date, teams: [] };
  },

  /** PUT: the day ends up with exactly the teams listed. */
  replace: async (date: string, roster: Roster) => {
    await db.transaction(async (tx) => {
      await deleteDay(tx, date);
      await writeTeams(tx, date, roster);
    });
    return roster.length ? get(date) : { date, teams: [] };
  },

  /** PATCH: only the teams listed change. */
  upsert: async (date: string, roster: Roster) => {
    await db.transaction((tx) => writeTeams(tx, date, roster));
    return get(date);
  },

  remove: async (date: string) => {
    const deleted = await db.transaction((tx) => deleteDay(tx, date));
    if (!deleted.length) throw notFound('Escala não encontrada para essa data');
  },
};

export const teamsPerDayRoutes = {
  collection: {
    GET: handle(async (req: Request) => Response.json(await list(parseQuery(req, v.dateRangeQuery)))),
    POST: handle(async (req: Request) =>
      Response.json(await teamsPerDayRepo.create(await parseBody(req, v.teamsPerDayCreate)), { status: 201 }),
    ),
  },
  item: {
    GET: handle(async (_req: Request, ctx: DateContext) => Response.json(await get(await dateParam(ctx)))),
    PUT: handle(async (req: Request, ctx: DateContext) => {
      const date = await dateParam(ctx);
      const { teams: roster } = await parseBody(req, v.teamsPerDayUpdate);
      return Response.json(await teamsPerDayRepo.replace(date, roster));
    }),
    PATCH: handle(async (req: Request, ctx: DateContext) => {
      const date = await dateParam(ctx);
      const { teams: roster } = await parseBody(req, v.teamsPerDayUpdate);
      return Response.json(await teamsPerDayRepo.upsert(date, roster));
    }),
    DELETE: handle(async (_req: Request, ctx: DateContext) => {
      await teamsPerDayRepo.remove(await dateParam(ctx));
      return new Response(null, { status: 204 });
    }),
  },
};
