import { dateParam, handle, parseBody, type DateContext } from '@/src/server/http';
import { teamsPerDayHistoryRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { teamsPerDayHistoryUpdate } from '@/src/server/validation';

export const GET = handle(async (_req: Request, ctx: DateContext) =>
  Response.json(await teamsPerDayHistoryRepo.get(await dateParam(ctx))),
);

/** Creates or replaces the whole day. */
export const PUT = requireLogin(async (req: Request, ctx: DateContext) => {
  const date = await dateParam(ctx);
  const { teams } = await parseBody(req, teamsPerDayHistoryUpdate);
  return Response.json(await teamsPerDayHistoryRepo.replace(date, teams));
});

/** Only the teams sent change. */
export const PATCH = requireLogin(async (req: Request, ctx: DateContext) => {
  const date = await dateParam(ctx);
  const { teams } = await parseBody(req, teamsPerDayHistoryUpdate);
  return Response.json(await teamsPerDayHistoryRepo.merge(date, teams));
});

export const DELETE = requireLogin(async (_req: Request, ctx: DateContext) => {
  await teamsPerDayHistoryRepo.remove(await dateParam(ctx));
  return new Response(null, { status: 204 });
});
