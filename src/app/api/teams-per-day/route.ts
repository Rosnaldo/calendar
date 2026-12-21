import { handle, parseBody, parseQuery } from '@/src/server/http';
import { teamsPerDayRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { dateRangeQuery, teamsPerDayCreate } from '@/src/server/validation';

export const GET = handle(async (req: Request) =>
  Response.json(await teamsPerDayRepo.list(parseQuery(req, dateRangeQuery))),
);

export const POST = requireLogin(async (req: Request) =>
  Response.json(await teamsPerDayRepo.create(await parseBody(req, teamsPerDayCreate)), { status: 201 }),
);
