import { handle, parseBody, parseQuery } from '@/src/server/http';
import { teamDayEmployeesRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { dateRangeQuery, teamDayEmployeesCreate } from '@/src/server/validation';

export const GET = handle(async (req: Request) =>
  Response.json(await teamDayEmployeesRepo.list(parseQuery(req, dateRangeQuery))),
);

export const POST = requireLogin(async (req: Request) =>
  Response.json(await teamDayEmployeesRepo.create(await parseBody(req, teamDayEmployeesCreate)), { status: 201 }),
);
