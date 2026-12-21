import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Employee, ExclusionRule, SubstitutionRule } from '../types';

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
    clientId: text('client_id').references(() => clients.id),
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

// ---- Authentication (Better Auth) --------------------------------------------
// In the `neon_auth` schema, where Neon Auth keeps its users: someone added in
// the Neon Auth dashboard can log in here. Same layout as Neon Auth's tables
// (camelCase columns, uuid ids made by the database), so src/server/auth.ts sets
// generateId: 'uuid'. On prod Neon Auth created these tables; locally migration
// 0008 does. People who log in, unrelated to `employees`.
// Sessions and accounts are the only rows deleted by cascade (with their user).
export const neonAuth = pgSchema('neon_auth');

const authId = () => uuid('id').primaryKey().defaultRandom();
const authTimestamps = {
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

export const user = neonAuth.table('user', {
  id: authId(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').default(false).notNull(),
  image: text('image'),
  ...authTimestamps,
});

export const session = neonAuth.table(
  'session',
  {
    id: authId(),
    expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ipAddress'),
    userAgent: text('userAgent'),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...authTimestamps,
  },
  (t) => [index('session_user_idx').on(t.userId)],
);

/** Login methods of a user (the Google account, linked on the first login). */
export const account = neonAuth.table(
  'account',
  {
    id: authId(),
    accountId: text('accountId').notNull(),
    providerId: text('providerId').notNull(),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('accessToken'),
    refreshToken: text('refreshToken'),
    idToken: text('idToken'),
    accessTokenExpiresAt: timestamp('accessTokenExpiresAt', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    ...authTimestamps,
  },
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = neonAuth.table(
  'verification',
  {
    id: authId(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
    ...authTimestamps,
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);

/** Login attempts per IP, shared by all serverless instances. Ours, so in `public`. */
export const rateLimit = pgTable('rate_limit', {
  // Made by the database, like every auth id (generateId: 'uuid' in auth.ts).
  id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
