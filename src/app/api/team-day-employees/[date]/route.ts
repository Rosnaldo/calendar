import { dateParam, handle, parseBody, type DateContext } from '@/src/server/http';
import { teamDayEmployeesRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { teamDayEmployeesUpdate } from '@/src/server/validation';

export const GET = handle(async (_req: Request, ctx: DateContext) =>
  Response.json(await teamDayEmployeesRepo.get(await dateParam(ctx))),
);

/** Creates or replaces the whole day. */
export const PUT = requireLogin(async (req: Request, ctx: DateContext) => {
  const date = await dateParam(ctx);
  const { teams } = await parseBody(req, teamDayEmployeesUpdate);
  return Response.json(await teamDayEmployeesRepo.replace(date, teams));
});

/** Only the teams sent change. */
export const PATCH = requireLogin(async (req: Request, ctx: DateContext) => {
  const date = await dateParam(ctx);
  const { teams } = await parseBody(req, teamDayEmployeesUpdate);
  return Response.json(await teamDayEmployeesRepo.upsert(date, teams));
});

export const DELETE = requireLogin(async (_req: Request, ctx: DateContext) => {
  await teamDayEmployeesRepo.remove(await dateParam(ctx));
  return new Response(null, { status: 204 });
});
