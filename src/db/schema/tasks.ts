import { boolean, index, pgTable, real, text } from 'drizzle-orm/pg-core';
import { clients } from './clients';
import { day, newId, timestamps } from './columns';
import { recurrentTasks } from './recurrentTasks';
import { teams } from './teams';

export const tasks = pgTable(
  'tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId('task')),
    teamId: text('team_id').references(() => teams.id, { onDelete: 'set null' }),
    clientId: text('client_id').references(() => clients.id),
    date: day('date').notNull(),
    startHour: real('start_hour').notNull(),
    duration: real('duration').notNull(),
    clientNotes: text('client_notes'),
    isSubstitutionTask: boolean('is_substitution_task').default(false).notNull(),
    recurrentTaskId: text('recurrent_task_id').references(() => recurrentTasks.id, {
      onDelete: 'set null',
    }),
    originalDate: day('original_date'),
    ...timestamps,
  },
  (t) => [index('tasks_date_idx').on(t.date), index('tasks_team_date_idx').on(t.teamId, t.date)],
);
