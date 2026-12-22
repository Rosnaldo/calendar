import { pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { employees } from './employees';
import { tasks } from './tasks';

export const taskEmployees = pgTable(
  'task_employees',
  {
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.employeeId] })],
);
