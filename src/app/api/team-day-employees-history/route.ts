import { handle, parseBody, parseQuery } from '@/src/server/http';
import { teamDayEmployeesHistoryRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { dateRangeQuery, teamDayEmployeesHistoryCreate } from '@/src/server/validation';

export const GET = handle(async (req: Request) =>
  Response.json(await teamDayEmployeesHistoryRepo.list(parseQuery(req, dateRangeQuery))),
);

export const POST = requireLogin(async (req: Request) =>
  Response.json(await teamDayEmployeesHistoryRepo.create(await parseBody(req, teamDayEmployeesHistoryCreate)), { status: 201 }),
);
