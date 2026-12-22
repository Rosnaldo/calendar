import type { AnyTask, Client, TaskHistory } from '../types';

/**
 * The copy of a client kept in task_history: only the client's own fields, so the
 * history row stays the same when the client is later edited or deleted.
 */
export function clientSnapshot(client: Client | null | undefined): Client | null {
  if (!client) return null;
  const copy: Client = { id: client.id, name: client.name };
  if (client.address) copy.address = client.address;
  if (client.addressComplement) copy.addressComplement = client.addressComplement;
  if (client.phone) copy.phone = client.phone;
  if (client.email) copy.email = client.email;
  return copy;
}

export const findClientSnapshot = (clientId: string | null | undefined, clients: Client[]): Client | null =>
  clientId && clientId !== 'none' ? clientSnapshot(clients.find((c) => c.id === clientId)) : null;

/** The client of any task: the copy of a history task, else the live client it points to. */
export function clientOfTask(task: Partial<AnyTask | TaskHistory> | null | undefined, clients: Client[]): Client | null {
  if (!task) return null;
  if ('client' in task && task.client) return task.client;
  const clientId = 'clientId' in task ? task.clientId : null;
  return clientId ? (clients.find((c) => c.id === clientId) ?? null) : null;
}

/** A live task's fields for history: `clientId` becomes the copy of the client. */
export function withClientSnapshot<T extends { clientId?: string | null }>(
  task: T,
  clients: Client[],
): Omit<T, 'clientId'> & { client: Client | null } {
  const { clientId, ...rest } = task;
  return { ...rest, client: findClientSnapshot(clientId, clients) };
}
