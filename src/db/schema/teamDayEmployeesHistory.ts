import { integer, pgTable, primaryKey, text, unique } from 'drizzle-orm/pg-core';
import { day } from './columns';

// Frozen copy of team_day_employees for closed days. Like task_history, it has no
// foreign keys and keeps the employee's data, to survive later edits or deletions.
// A closed day on which nobody was scheduled has no rows.
export const teamDayEmployeesHistory = pgTable(
  'team_day_employees_history',
  {
    date: day('date').notNull(),
    teamId: text('team_id').notNull(),
    employeeId: text('employee_id').notNull(),
    position: integer('position').notNull().default(0), // order within the team
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
  },
  (t) => [
    primaryKey({ columns: [t.date, t.teamId, t.employeeId] }),
    unique('team_day_employees_history_one_team_per_day').on(t.date, t.employeeId),
  ],
);
