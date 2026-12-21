import 'server-only';
import { asc, eq, max } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { teams } from '../../db/schema';
import { compact, deleteUnused, notFound } from '../http';
import type * as v from '../validation';
import { hasFields } from './shared';

export const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'equipe';

export const teamRepo = {
  list: async () => (await db.select().from(teams).orderBy(asc(teams.position), asc(teams.createdAt))).map((r) => compact(r)),

  get: async (id: string) => {
    const [row] = await db.select().from(teams).where(eq(teams.id, id));
    if (!row) throw notFound('Equipe não encontrada');
    return compact(row);
  },

  create: async (data: z.output<typeof v.teamCreate>) => {
    let position = data.position;
    if (position === undefined) {
      const [{ last }] = await db.select({ last: max(teams.position) }).from(teams);
      position = (last ?? -1) + 1;
    }
    const [row] = await db
      .insert(teams)
      .values({ ...data, position, slug: data.slug ?? slugify(data.name) })
      .returning();
    return compact(row);
  },

  update: async (id: string, data: z.output<typeof v.teamUpdate>) => {
    if (!hasFields(data)) return teamRepo.get(id);
    const [row] = await db.update(teams).set(data).where(eq(teams.id, id)).returning();
    if (!row) throw notFound('Equipe não encontrada');
    return compact(row);
  },

  remove: async (id: string) => {
    const [row] = await deleteUnused(
      () => db.delete(teams).where(eq(teams.id, id)).returning({ id: teams.id }),
      'Equipe possui escalas; exclua essas escalas antes',
    );
    if (!row) throw notFound('Equipe não encontrada');
  },
};
