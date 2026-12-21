import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import type { Employee, ExclusionRule, SubstitutionRule, TeamsPerDayHistory } from '../types';

const newId = (prefix: string) => () => `${prefix}-${crypto.randomUUID()}`;

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

// YYYY-MM-DD strings, matching the frontend types.
const day = (name: string) => date(name, { mode: 'string' });

export const clients = pgTable('clients', {
  id: text('id').primaryKey().$defaultFn(newId('client')),
  name: text('name').notNull(),
  address: text('address'),
  addressNumber: text('address_number'),
  addressComplement: text('address_complement'),
  phone: text('phone'),
  email: text('email'),
  ...timestamps,
});

export const employees = pgTable('employees', {
  id: text('id').primaryKey().$defaultFn(newId('emp')),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  ...timestamps,
});

export const teams = pgTable('teams', {
  id: text('id').primaryKey().$defaultFn(newId('team')),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  position: integer('position').notNull().default(0), // display order
  ...timestamps,
});

export const recurrentTasks = pgTable(
  'recurrent_tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId('task-recurrent')),
    teamId: text('team_id').references(() => teams.id, { onDelete: 'set null' }),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'cascade' }),
    date: day('date').notNull(), // first occurrence
    startHour: real('start_hour').notNull(),
    duration: real('duration').notNull(),
    clientNotes: text('client_notes'),
    recurrenceType: text('recurrence_type', { enum: ['semanal', 'quinzenal', 'mensal'] }),
    recurrenceWeekdays: text('recurrence_weekdays').array(),
    completedDates: text('completed_dates').array(),
    validUntil: day('valid_until'),
    limiteDate: day('limite_date'),
    exceptions: jsonb('exceptions').$type<{
      substitutions?: SubstitutionRule[];
      exclusions?: ExclusionRule[];
    }>(),
    ...timestamps,
  },
  (t) => [index('recurrent_tasks_team_idx').on(t.teamId)],
);

export const tasks = pgTable(
  'tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId('task')),
    teamId: text('team_id').references(() => teams.id, { onDelete: 'set null' }),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'cascade' }),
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

export const taskEmployees = pgTable(
  'task_employees',
  {
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.employeeId] })],
);

export const recurrentTaskEmployees = pgTable(
  'recurrent_task_employees',
  {
    recurrentTaskId: text('recurrent_task_id').notNull(),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.recurrentTaskId, t.employeeId] }),
    // Explicit name: the generated one exceeds Postgres' 63-character limit.
    foreignKey({
      name: 'recurrent_task_employees_task_fk',
      columns: [t.recurrentTaskId],
      foreignColumns: [recurrentTasks.id],
    }).onDelete('cascade'),
  ],
);

// Frozen snapshot of a concluded day. No foreign keys on purpose: history must
// survive later edits or deletions of teams, clients and employees.
export const taskHistory = pgTable(
  'task_history',
  {
    id: text('id').primaryKey().$defaultFn(newId('hist')),
    teamId: text('team_id'),
    clientId: text('client_id'),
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

export const tasksRelations = relations(tasks, ({ many }) => ({
  taskEmployees: many(taskEmployees),
}));

export const taskEmployeesRelations = relations(taskEmployees, ({ one }) => ({
  task: one(tasks, { fields: [taskEmployees.taskId], references: [tasks.id] }),
  employee: one(employees, { fields: [taskEmployees.employeeId], references: [employees.id] }),
}));

export const recurrentTasksRelations = relations(recurrentTasks, ({ many }) => ({
  recurrentTaskEmployees: many(recurrentTaskEmployees),
}));

export const recurrentTaskEmployeesRelations = relations(recurrentTaskEmployees, ({ one }) => ({
  recurrentTask: one(recurrentTasks, {
    fields: [recurrentTaskEmployees.recurrentTaskId],
    references: [recurrentTasks.id],
  }),
  employee: one(employees, {
    fields: [recurrentTaskEmployees.employeeId],
    references: [employees.id],
  }),
}));

// ---- Teams per day (escala) --------------------------------------------------
// One row per (date, team) that has a roster for that day, even an empty one:
// the frontend treats "no roster" and "empty roster" differently.
export const teamDays = pgTable(
  'team_days',
  {
    date: day('date').notNull(),
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.date, t.teamId] })],
);

export const teamDayEmployees = pgTable(
  'team_day_employees',
  {
    date: day('date').notNull(),
    teamId: text('team_id').notNull(),
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0), // order within the team
  },
  (t) => [
    primaryKey({ columns: [t.date, t.teamId, t.employeeId] }),
    foreignKey({
      name: 'team_day_employees_team_day_fk',
      columns: [t.date, t.teamId],
      foreignColumns: [teamDays.date, teamDays.teamId],
    }).onDelete('cascade'),
    // An employee works in at most one team per day.
    unique('team_day_employees_one_team_per_day').on(t.date, t.employeeId),
  ],
);

// Frozen roster of a concluded day (TeamsPerDayHistory). Stored as a snapshot
// with no foreign keys, like task_history.
export const teamsPerDayHistory = pgTable('teams_per_day_history', {
  date: day('date').primaryKey(),
  teams: jsonb('teams').$type<TeamsPerDayHistory['teams']>().notNull(),
  ...timestamps,
});

// ---- Authentication (Better Auth) --------------------------------------------
// Property names and columns follow Better Auth's core schema; src/server/auth.ts
// maps these tables. People who log in, unrelated to `employees`.
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  ...timestamps,
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [index('session_user_idx').on(t.userId)],
);

/** Login methods of a user; the password hash is here (providerId "credential"). */
export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    ...timestamps,
  },
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);

/** Login attempts per IP, shared by all serverless instances. */
export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
