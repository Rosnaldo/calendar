import { handle, parseBody, parseQuery } from '@/src/server/http';
import { teamsPerDayHistoryRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { dateRangeQuery, teamsPerDayHistoryCreate } from '@/src/server/validation';

export const GET = handle(async (req: Request) =>
  Response.json(await teamsPerDayHistoryRepo.list(parseQuery(req, dateRangeQuery))),
);

export const POST = requireLogin(async (req: Request) =>
  Response.json(await teamsPerDayHistoryRepo.create(await parseBody(req, teamsPerDayHistoryCreate)), { status: 201 }),
);
