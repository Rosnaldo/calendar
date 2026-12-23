import { closeMonth } from '@/src/server/closeMonth';
import { handle, parseBody } from '@/src/server/http';
import { closedMonthRepo } from '@/src/server/repositories';
import { requireLogin } from '@/src/server/requireLogin';
import { closedMonthCreate } from '@/src/server/validation';

export const GET = handle(async () => Response.json(await closedMonthRepo.list()));

/** Closes a month: its days go to history (see closeMonth). */
export const POST = requireLogin(async (req: Request) => {
  const { year, month } = await parseBody(req, closedMonthCreate);
  return Response.json(await closeMonth(year, month), { status: 201 });
});
