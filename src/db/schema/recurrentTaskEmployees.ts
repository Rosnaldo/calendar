import { foreignKey, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { employees } from './employees';
import { recurrentTasks } from './recurrentTasks';

export const recurrentTaskEmployees = pgTable(
  'recurrent_task_employees',
  {
    recurrentTaskId: text('recurrent_task_id').notNull(),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id),
  },
  (t) => [
    primaryKey({ columns: [t.recurrentTaskId, t.employeeId] }),
    // Explicit name: the generated one exceeds Postgres' 63-character limit.
    foreignKey({
      name: 'recurrent_task_employees_task_fk',
      columns: [t.recurrentTaskId],
      foreignColumns: [recurrentTasks.id],
    }),
  ],
);
