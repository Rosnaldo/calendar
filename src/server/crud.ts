import 'server-only';
import type { z, ZodType } from 'zod';
import { handle, parseBody, parseQuery, type IdContext } from './http';
import { dateRangeQuery } from './validation';

type Repo<C, U, L> = {
  list: (q: L) => Promise<unknown>;
  get: (id: string) => Promise<unknown>;
  create: (data: C) => Promise<unknown>;
  update: (id: string, data: U) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
};

/** Standard REST handlers: collection (GET list, POST) and item (GET, PATCH, DELETE). */
export function crudRoutes<CS extends ZodType, US extends ZodType, LS extends ZodType = typeof dateRangeQuery>(
  repo: Repo<z.output<CS>, z.output<US>, z.output<LS>>,
  /** `list`: the list's query string (default: dateRangeQuery). */
  schemas: { create: CS; update: US; list?: LS },
) {
  const listQuery = (schemas.list ?? dateRangeQuery) as LS;
  return {
    collection: {
      GET: handle(async (req: Request) => Response.json(await repo.list(parseQuery(req, listQuery)))),
      POST: handle(async (req: Request) =>
        Response.json(await repo.create(await parseBody(req, schemas.create)), { status: 201 }),
      ),
    },
    item: {
      GET: handle(async (_req: Request, ctx: IdContext) => Response.json(await repo.get((await ctx.params).id))),
      PATCH: handle(async (req: Request, ctx: IdContext) =>
        Response.json(await repo.update((await ctx.params).id, await parseBody(req, schemas.update))),
      ),
      DELETE: handle(async (_req: Request, ctx: IdContext) => {
        await repo.remove((await ctx.params).id);
        return new Response(null, { status: 204 });
      }),
    },
  };
}
