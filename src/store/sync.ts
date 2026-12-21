/**
 * Persists store collections to the API.
 *
 * Each store registers its collection (how to list items, build the API payload,
 * save and delete). While sync is running, any change to a registered store is
 * debounced, compared with the last state known to be on the server, and only
 * the differences are sent: created and changed items are saved, missing ones
 * deleted. Because the comparison is on the store contents, every way the
 * screens change data (add, edit, drag, resize, setX(prev => ...)) is saved.
 */
import { ApiError } from '../lib/api';

export interface SyncCollection<T> {
  /** Collection name, used in error messages. */
  name: string;
  /**
   * Save order: lower first (e.g. clients before the tasks that reference them).
   * Deletes run in the reverse order.
   */
  order: number;
  items(): T[];
  key(item: T): string;
  /** Data sent to the API. `null` means the item should not exist on the server. */
  payload(item: T): object | null;
  /** Creates or updates; `existsOnServer` tells which. */
  save(key: string, payload: object, existsOnServer: boolean): Promise<void>;
  remove(key: string): Promise<void>;
  subscribe(onChange: () => void): () => void;
}

export interface SyncFailure {
  collection: string;
  key: string;
  action: 'save' | 'delete';
  error: unknown;
}

type AnyCollection = SyncCollection<any>;

const DEBOUNCE_MS = 400;

const collections = new Map<string, AnyCollection>();
/** Per collection: key → JSON of the payload last confirmed on the server. */
const baseline = new Map<string, Map<string, string>>();

let running = false;
let unsubscribers: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let flushing: Promise<void> | null = null;
let flushAgain = false;
let onFailure: (failures: SyncFailure[]) => void = () => {};
let onSynced: (collections: string[]) => void = () => {};

export function registerCollection<T>(collection: SyncCollection<T>) {
  collections.set(collection.name, collection);
}

function serverState(name: string): Map<string, string> {
  let map = baseline.get(name);
  if (!map) baseline.set(name, (map = new Map()));
  return map;
}

function snapshot(collection: AnyCollection, items: unknown[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    const payload = collection.payload(item);
    if (payload) map.set(collection.key(item), JSON.stringify(payload));
  }
  return map;
}

/** Declares `items` as the state currently on the server for that collection. */
export function setBaseline<T>(name: string, items: T[]) {
  const collection = collections.get(name);
  if (!collection) throw new Error(`Unknown sync collection: ${name}`);
  baseline.set(name, snapshot(collection, items));
}

/**
 * True when the store holds changes for that collection not yet confirmed by
 * the server (or a save is in progress), so server data must not replace it.
 */
export function hasPendingChanges(name: string): boolean {
  const collection = collections.get(name);
  if (!collection) throw new Error(`Unknown sync collection: ${name}`);
  if (flushing) return true;
  const server = serverState(name);
  const current = snapshot(collection, collection.items());
  if (current.size !== server.size) return true;
  for (const [key, json] of current) if (server.get(key) !== json) return true;
  return false;
}

/** Declares the current contents of every store as the server state (nothing pending). */
export function markAllSynced() {
  for (const c of collections.values()) baseline.set(c.name, snapshot(c, c.items()));
}

function schedule() {
  if (!running) return;
  clearTimeout(timer);
  timer = setTimeout(() => void flushNow(), DEBOUNCE_MS);
}

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') void flushNow();
}

export function startSync(options: {
  onFailure: (failures: SyncFailure[]) => void;
  /** Called after a round of saves with the collections changed on the server. */
  onSynced?: (collections: string[]) => void;
}) {
  if (running) return;
  running = true;
  onFailure = options.onFailure;
  onSynced = options.onSynced ?? (() => {});
  unsubscribers = [...collections.values()].map((c) => c.subscribe(schedule));
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
  schedule();
}

export function stopSync() {
  running = false;
  clearTimeout(timer);
  unsubscribers.forEach((u) => u());
  unsubscribers = [];
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
}

/** Sends pending changes now. Resolves when the server is up to date (or the attempt failed). */
export async function flushNow(): Promise<void> {
  clearTimeout(timer);
  if (flushing) {
    flushAgain = true;
    return flushing;
  }
  flushing = (async () => {
    const changed = new Set<string>();
    let failed = false;
    try {
      do {
        flushAgain = false;
        const round = await flushOnce();
        round.synced.forEach((name) => changed.add(name));
        if (round.failures.length) {
          failed = true;
          onFailure(round.failures);
        }
      } while (flushAgain && running);
    } finally {
      flushing = null;
    }
    // After a failure everything is reloaded anyway (see onFailure in DataLoader).
    if (!failed && changed.size) onSynced([...changed]);
  })();
  return flushing;
}

async function flushOnce(): Promise<{ failures: SyncFailure[]; synced: Set<string> }> {
  const failures: SyncFailure[] = [];
  const synced = new Set<string>();
  const byOrder = [...collections.values()].sort((a, b) => a.order - b.order);
  const orders = [...new Set(byOrder.map((c) => c.order))];

  // Diff every collection against what the server has.
  const plans = new Map<string, { saves: [string, object, boolean][]; deletes: string[] }>();
  for (const c of byOrder) {
    const server = serverState(c.name);
    const saves: [string, object, boolean][] = [];
    const current = new Set<string>();
    for (const item of c.items()) {
      const payload = c.payload(item);
      if (!payload) continue;
      const key = c.key(item);
      current.add(key);
      if (server.get(key) !== JSON.stringify(payload)) saves.push([key, payload, server.has(key)]);
    }
    const deletes = [...server.keys()].filter((k) => !current.has(k));
    plans.set(c.name, { saves, deletes });
  }

  const save = async (c: AnyCollection, key: string, payload: object, exists: boolean) => {
    try {
      await c.save(key, payload, exists);
      serverState(c.name).set(key, JSON.stringify(payload));
      synced.add(c.name);
    } catch (error) {
      failures.push({ collection: c.name, key, action: 'save', error });
    }
  };

  const remove = async (c: AnyCollection, key: string) => {
    try {
      await c.remove(key);
    } catch (error) {
      // Already gone on the server (e.g. removed in another tab): nothing to do.
      if (!(error instanceof ApiError && error.status === 404)) {
        failures.push({ collection: c.name, key, action: 'delete', error });
        return;
      }
    }
    serverState(c.name).delete(key);
    synced.add(c.name);
  };

  // Saves, lowest order first; collections with the same order run together.
  for (const order of orders) {
    await Promise.all(
      byOrder
        .filter((c) => c.order === order)
        .flatMap((c) =>
          plans.get(c.name)!.saves.map(([key, payload, exists]) => save(c, key, payload, exists)),
        ),
    );
  }

  // Deletes, highest order first (tasks before the clients they reference).
  for (const order of [...orders].reverse()) {
    await Promise.all(
      byOrder
        .filter((c) => c.order === order)
        .flatMap((c) => plans.get(c.name)!.deletes.map((key) => remove(c, key))),
    );
  }

  return { failures, synced };
}

/**
 * Deletes an item the server may refuse to delete: asks the server first and
 * changes the screen only if it accepts (otherwise throws its error). Removing
 * it from the store first would also save, e.g., the rosters without a deleted
 * employee before the server could check them.
 */
export async function deleteOnServer(
  name: string,
  key: string,
  removeFromStore: () => void,
  /** Collections the server also changes with this delete, to refetch. */
  alsoChanged: string[] = [],
): Promise<void> {
  const collection = collections.get(name);
  if (!collection) throw new Error(`Unknown sync collection: ${name}`);
  await flushNow(); // the server must know the latest changes to decide
  try {
    await collection.remove(key);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error; // 404: already gone
  }
  serverState(name).delete(key);
  removeFromStore();
  onSynced([name, ...alsoChanged]);
}

// ---- Helpers shared by the store registrations ------------------------------

/** Trimmed text or null, so '' / undefined / null compare equal. */
export const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Saves an id-based resource: POST when new, PATCH when it already exists. */
export const resourceSaver =
  (path: string, send: (method: 'POST' | 'PATCH', path: string, body: object) => Promise<unknown>) =>
  async (key: string, payload: object, existsOnServer: boolean) => {
    if (existsOnServer) await send('PATCH', `${path}/${encodeURIComponent(key)}`, payload);
    else await send('POST', path, payload);
  };
