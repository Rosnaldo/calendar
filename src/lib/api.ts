/** Error carrying the API's `{ error }` message and HTTP status. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Params = Record<string, string | undefined>;

function withQuery(path: string, params?: Params) {
  const entries = Object.entries(params ?? {}).filter((e): e is [string, string] => !!e[1]);
  return entries.length ? `${path}?${new URLSearchParams(entries)}` : path;
}

export async function apiGet<T>(path: string, params?: Params, signal?: AbortSignal): Promise<T> {
  const res = await fetch(withQuery(path, params), { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw await errorFrom(res, `Erro ${res.status} ao carregar ${path}`);
  return res.json() as Promise<T>;
}

async function errorFrom(res: Response, fallback: string): Promise<ApiError> {
  let message = fallback;
  try {
    const body = await res.json();
    if (typeof body?.error === 'string') message = body.error;
  } catch {
    // non-JSON error body: keep the fallback message
  }
  return new ApiError(res.status, message);
}

/** POST / PUT / PATCH / DELETE with a JSON body. Returns the parsed response, or undefined for 204. */
export async function apiSend<T = unknown>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw await errorFrom(res, `Erro ${res.status} em ${method} ${path}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}
