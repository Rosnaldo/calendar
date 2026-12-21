import 'server-only';
import { ZodError, type ZodType, z } from 'zod';
import { isoDayParam } from './validation';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (message: string) => new HttpError(404, message);

export type IdContext = { params: Promise<{ id: string }> };
export type DateContext = { params: Promise<{ date: string }> };

/** Reads and validates the `[date]` route segment (YYYY-MM-DD). */
export const dateParam = async (ctx: DateContext) => isoDayParam.parse((await ctx.params).date);

/** Postgres error code, whether thrown directly or wrapped by Drizzle. */
function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  const code = typeof e?.code === 'string' ? e.code : e?.cause?.code;
  return typeof code === 'string' ? code : undefined;
}

/** Runs a delete, answering 409 with `message` if other records still use the row. */
export async function deleteUnused<T>(run: () => Promise<T>, message: string): Promise<T> {
  try {
    return await run();
  } catch (err) {
    // foreign_key_violation / restrict_violation
    if (['23503', '23001'].includes(pgCode(err) ?? '')) throw new HttpError(409, message);
    throw err;
  }
}

function pgConstraint(err: unknown): string | undefined {
  const e = err as { constraint_name?: unknown; cause?: { constraint_name?: unknown } };
  const name = e?.constraint_name ?? e?.cause?.constraint_name;
  return typeof name === 'string' ? name : undefined;
}

/** Friendlier messages for specific constraints. */
const constraintMessages: Record<string, string> = {
  team_day_employees_one_team_per_day: 'Empregado já está alocado em outra equipe nesse dia',
  team_day_employees_history_one_team_per_day: 'Empregado já está registrado em outra equipe nesse dia',
};

function pgDetail(err: unknown): string | undefined {
  const e = err as { detail?: unknown; cause?: { detail?: unknown } };
  const detail = e?.detail ?? e?.cause?.detail;
  return typeof detail === 'string' ? detail : undefined;
}

function toResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const { formErrors, fieldErrors } = z.flattenError(err);
    return Response.json(
      { error: formErrors[0] ?? 'Dados inválidos', issues: fieldErrors },
      { status: 400 },
    );
  }
  switch (pgCode(err)) {
    case '23503': // foreign_key_violation
      return Response.json(
        { error: 'Referência inválida: registro relacionado não existe', detail: pgDetail(err) },
        { status: 400 },
      );
    case '23505': // unique_violation
      return Response.json(
        {
          error: constraintMessages[pgConstraint(err) ?? ''] ?? 'Já existe um registro com esses dados',
          detail: pgDetail(err),
        },
        { status: 409 },
      );
  }
  console.error(err);
  return Response.json({ error: 'Erro interno do servidor' }, { status: 500 });
}

/** Wraps a route handler so thrown errors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      return toResponse(err);
    }
  };
}

export async function parseBody<T extends ZodType>(req: Request, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, 'Corpo da requisição deve ser JSON válido');
  }
  return schema.parse(body);
}

export function parseQuery<T extends ZodType>(req: Request, schema: T): z.output<T> {
  return schema.parse(Object.fromEntries(new URL(req.url).searchParams));
}

/** Drops null values so responses match the frontend's optional fields. */
export function compact<T extends Record<string, unknown>>(row: T, keepNull: string[] = []) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v !== null || keepNull.includes(k)) out[k] = v;
  }
  return out;
}
