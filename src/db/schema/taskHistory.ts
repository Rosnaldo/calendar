import { sql } from 'drizzle-orm';
import { boolean, index, jsonb, pgTable, real, text } from 'drizzle-orm/pg-core';
import type { Client, Employee } from '../../types';
import { day, newId, timestamps } from './columns';

// Frozen snapshot of a concluded day. No foreign keys on purpose: history must
// survive later edits or deletions of teams, clients and employees.
export const taskHistory = pgTable(
  'task_history',
  {
    id: text('id').primaryKey().$defaultFn(newId('hist')),
    teamId: text('team_id'),
    // Copy of the client as it was, like `employees`: survives edits or deletion of the client.
    client: jsonb('client').$type<Client>(),
    date: day('date').notNull(),
    startHour: real('start_hour').notNull(),
    duration: real('duration').notNull(),
    clientNotes: text('client_notes'),
    isSubstitutionTask: boolean('is_substitution_task').default(false).notNull(),
    recurrentTaskId: text('recurrent_task_id'),
    originalDate: day('original_date'),
    isRecurrent: boolean('is_recurrent').default(false).notNull(),
    recurrenceType: text('recurrence_type', { enum: ['semanal', 'quinzenal', 'mensal'] }),
    employees: jsonb('employees').$type<Employee[]>().default(sql`'[]'::jsonb`).notNull(),
    ...timestamps,
  },
  (t) => [index('task_history_date_idx').on(t.date)],
);
