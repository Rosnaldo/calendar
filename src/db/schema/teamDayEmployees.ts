import { integer, pgTable, primaryKey, text, unique } from 'drizzle-orm/pg-core';
import { day } from './columns';
import { employees } from './employees';
import { teams } from './teams';

// One row per employee in a team on a date. A team without rows is empty that day.
export const teamDayEmployees = pgTable(
  'team_day_employees',
  {
    date: day('date').notNull(),
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id),
    position: integer('position').notNull().default(0), // order within the team
  },
  (t) => [
    primaryKey({ columns: [t.date, t.teamId, t.employeeId] }),
    // An employee works in at most one team per day.
    unique('team_day_employees_one_team_per_day').on(t.date, t.employeeId),
  ],
);
