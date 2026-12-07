import 'server-only';
import { and, asc, eq, gte, lte, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../db';
import { teamsPerDayHistory } from '../db/schema';
import type { TeamsPerDayHistory } from '../types';
import { dateParam, handle, notFound, parseBody, parseQuery, type DateContext } from './http';
import * as v from './validation';

type Roster = z.output<typeof v.teamsPerDayHistoryUpdate>['teams'];

const out = (row: typeof teamsPerDayHistory.$inferSelect): TeamsPerDayHistory => ({
  date: row.date,
  teams: row.teams,
});

const notFoundForDate = () => notFound('Histórico de escala não encontrado para essa data');

async function list(q: z.output<typeof v.dateRangeQuery>) {
  const conds: SQL[] = [];
  if (q.date) conds.push(eq(teamsPerDayHistory.date, q.date));
  if (q.from) conds.push(gte(teamsPerDayHistory.date, q.from));
  if (q.to) conds.push(lte(teamsPerDayHistory.date, q.to));
  const rows = await db
    .select()
    .from(teamsPerDayHistory)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(teamsPerDayHistory.date));
  return rows.map(out);
}

async function get(date: string) {
  const [row] = await db.select().from(teamsPerDayHistory).where(eq(teamsPerDayHistory.date, date));
  if (!row) throw notFoundForDate();
  return out(row);
}

export const teamsPerDayHistoryRepo = {
  list,
  get,

  create: async (data: z.output<typeof v.teamsPerDayHistoryCreate>) => {
    const [row] = await db.insert(teamsPerDayHistory).values(data).returning();
    return out(row);
  },

  /** PUT: creates or replaces the whole snapshot of the day. */
  replace: async (date: string, teams: Roster) => {
    const [row] = await db
      .insert(teamsPerDayHistory)
      .values({ date, teams })
      .onConflictDoUpdate({ target: teamsPerDayHistory.date, set: { teams, updatedAt: new Date() } })
      .returning();
    return out(row);
  },

  /** PATCH: replaces the teams listed (matched by slug) and appends new ones; others are kept. */
  merge: async (date: string, teams: Roster) =>
    db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(teamsPerDayHistory)
        .where(eq(teamsPerDayHistory.date, date))
        .for('update');
      if (!current) throw notFoundForDate();

      const incoming = new Map(teams.map((t) => [t.slug, t]));
      const merged = [
        ...current.teams.map((t) => incoming.get(t.slug) ?? t),
        ...teams.filter((t) => !current.teams.some((c) => c.slug === t.slug)),
      ];
      // Re-check the day-wide rules (e.g. one team per employee) on the result.
      const validated = v.teamsPerDayHistoryUpdate.parse({ teams: merged }).teams;

      const [row] = await tx
        .update(teamsPerDayHistory)
        .set({ teams: validated })
        .where(eq(teamsPerDayHistory.date, date))
        .returning();
      return out(row);
    }),

  remove: async (date: string) => {
    const deleted = await db
      .delete(teamsPerDayHistory)
      .where(eq(teamsPerDayHistory.date, date))
      .returning({ date: teamsPerDayHistory.date });
    if (!deleted.length) throw notFoundForDate();
  },
};

export const teamsPerDayHistoryRoutes = {
  collection: {
    GET: handle(async (req: Request) => Response.json(await list(parseQuery(req, v.dateRangeQuery)))),
    POST: handle(async (req: Request) =>
      Response.json(await teamsPerDayHistoryRepo.create(await parseBody(req, v.teamsPerDayHistoryCreate)), {
        status: 201,
      }),
    ),
  },
  item: {
    GET: handle(async (_req: Request, ctx: DateContext) => Response.json(await get(await dateParam(ctx)))),
    PUT: handle(async (req: Request, ctx: DateContext) => {
      const date = await dateParam(ctx);
      const { teams } = await parseBody(req, v.teamsPerDayHistoryUpdate);
      return Response.json(await teamsPerDayHistoryRepo.replace(date, teams));
    }),
    PATCH: handle(async (req: Request, ctx: DateContext) => {
      const date = await dateParam(ctx);
      const { teams } = await parseBody(req, v.teamsPerDayHistoryUpdate);
      return Response.json(await teamsPerDayHistoryRepo.merge(date, teams));
    }),
    DELETE: handle(async (_req: Request, ctx: DateContext) => {
      await teamsPerDayHistoryRepo.remove(await dateParam(ctx));
      return new Response(null, { status: 204 });
    }),
  },
};
