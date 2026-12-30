import { index, jsonb, pgTable, real, text } from 'drizzle-orm/pg-core';
import type { ExclusionRule, SubstitutionRule } from '../../types';
import { clients } from './clients';
import { day, newId, timestamps } from './columns';
import { teams } from './teams';

export const recurrentTasks = pgTable(
  'recurrent_tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId('task-recurrent')),
    teamId: text('team_id').references(() => teams.id, { onDelete: 'set null' }),
    clientId: text('client_id').references(() => clients.id),
    date: day('date').notNull(), // service date: its week and day of the month set the pattern
    startFrom: day('start_from'), // first day it applies
    startHour: real('start_hour').notNull(),
    duration: real('duration').notNull(),
    clientNotes: text('client_notes'),
    recurrenceType: text('recurrence_type', { enum: ['semanal', 'quinzenal', 'mensal'] }),
    recurrenceWeekdays: text('recurrence_weekdays').array(),
    completedDates: text('completed_dates').array(),
    validUntil: day('valid_until'),
    endAt: day('end_at'), // last day it applies
    exceptions: jsonb('exceptions').$type<{
      substitutions?: SubstitutionRule[];
      exclusions?: ExclusionRule[];
    }>(),
    ...timestamps,
  },
  (t) => [index('recurrent_tasks_team_idx').on(t.teamId)],
);
