import { z } from 'zod';
import { Weekday } from '../types';

const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
  }, 'Data inválida');

/** Trimmed optional text; empty strings are stored as null. */
const optionalText = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((v) => (v ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .pipe(z.email('E-mail inválido').nullable());

const requiredName = z.string().trim().min(1, 'Nome é obrigatório').max(200);
const id = z.string().trim().min(1).max(200);
const recurrenceType = z.enum(['semanal', 'quinzenal', 'mensal']);

/** Employees as the frontend sends them (full objects); only the ids are used. */
const employeeRefs = z.array(z.object({ id }).loose());

const employeeSnapshot = z.object({
  id,
  name: z.string(),
  email: z.string().optional(),
  phone: z.string().optional(),
});

/** Copy of a client kept in task_history (same fields as the client). */
const clientSnapshot = z.object({
  id,
  name: z.string(),
  address: z.string().optional(),
  addressComplement: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
});

// ---- Clients -----------------------------------------------------------------
export const clientCreate = z.object({
  id: id.optional(),
  name: requiredName,
  address: optionalText,
  addressComplement: optionalText,
  phone: optionalText,
  email: optionalEmail,
});
export const clientUpdate = clientCreate.omit({ id: true }).partial();

// ---- Employees ---------------------------------------------------------------
export const employeeCreate = z.object({
  id: id.optional(),
  name: requiredName,
  phone: optionalText,
  email: optionalEmail,
});
export const employeeUpdate = employeeCreate.omit({ id: true }).partial();

// ---- Teams -------------------------------------------------------------------
const slug = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug deve conter apenas letras minúsculas, números e hífens');

export const teamCreate = z.object({
  id: id.optional(),
  name: requiredName,
  slug: slug.optional(),
  position: z.number().int().min(0).optional(),
});
export const teamUpdate = teamCreate.omit({ id: true }).partial();

// ---- Tasks -------------------------------------------------------------------
const taskBase = {
  teamId: id.nullish(),
  clientId: id.nullish(),
  date: isoDay,
  startHour: z.number().min(0).max(24),
  duration: z.number().gt(0).max(24),
  clientNotes: optionalText,
};

const endsBeforeMidnight = (t: { startHour?: number; duration?: number }) =>
  t.startHour === undefined || t.duration === undefined || t.startHour + t.duration <= 24;
const endsBeforeMidnightMsg = { message: 'A tarefa deve terminar até 24h', path: ['duration'] };

const taskFields = z.object({
  id: id.optional(),
  ...taskBase,
  isSubstitutionTask: z.boolean().optional(),
  recurrentTaskId: id.nullish(),
  originalDate: isoDay.nullish(),
  employees: employeeRefs.optional(),
});
export const taskCreate = taskFields.refine(endsBeforeMidnight, endsBeforeMidnightMsg);
export const taskUpdate = taskFields
  .omit({ id: true })
  .partial()
  .refine(endsBeforeMidnight, endsBeforeMidnightMsg);

// ---- Recurrent tasks ---------------------------------------------------------
const recurrentTaskFields = z.object({
  id: id.optional(),
  ...taskBase,
  recurrenceType: recurrenceType.nullish(),
  recurrenceWeekdays: z.array(z.enum(Weekday)).nullish(),
  completedDates: z.array(isoDay).nullish(),
  validUntil: isoDay.nullish(),
  startFrom: isoDay.nullish(),
  endAt: isoDay.nullish(),
  exceptions: z
    .object({
      substitutions: z
        .array(
          z.object({
            id,
            taskId: id.optional(),
            date: isoDay,
          }),
        )
        .optional(),
      exclusions: z.array(z.object({ id, date: isoDay })).optional(),
    })
    .nullish(),
  employees: employeeRefs.optional(),
});
/** One substitution per day. Their dates are free of the schedule (see SubstitutionRule). */
const oneSubstitutionPerDay = (t: { exceptions?: { substitutions?: { date: string }[] } | null }) => {
  const dates = (t.exceptions?.substitutions ?? []).map((s) => s.date);
  return new Set(dates).size === dates.length;
};
const oneSubstitutionPerDayMsg = {
  message: 'Só pode haver uma substituição por dia',
  path: ['exceptions', 'substitutions'],
};

export const recurrentTaskCreate = recurrentTaskFields
  .refine(endsBeforeMidnight, endsBeforeMidnightMsg)
  .refine(oneSubstitutionPerDay, oneSubstitutionPerDayMsg);
export const recurrentTaskUpdate = recurrentTaskFields
  .omit({ id: true })
  .partial()
  .refine(endsBeforeMidnight, endsBeforeMidnightMsg)
  .refine(oneSubstitutionPerDay, oneSubstitutionPerDayMsg);

// ---- Task history ------------------------------------------------------------
const { clientId: _clientId, ...historyBase } = taskBase;
const taskHistoryFields = z.object({
  id: id.optional(),
  ...historyBase,
  client: clientSnapshot.nullish(),
  isSubstitutionTask: z.boolean().optional(),
  recurrentTaskId: id.nullish(),
  originalDate: isoDay.nullish(),
  isRecurrent: z.boolean().optional(),
  recurrenceType: recurrenceType.nullish(),
  employees: z.array(employeeSnapshot).optional(),
});
export const taskHistoryCreate = taskHistoryFields.refine(endsBeforeMidnight, endsBeforeMidnightMsg);
export const taskHistoryUpdate = taskHistoryFields
  .omit({ id: true })
  .partial()
  .refine(endsBeforeMidnight, endsBeforeMidnightMsg);

// ---- Query strings -----------------------------------------------------------
/** GET of the client and employee lists: alphabetical (name) or by creation date. */
export const listSortQuery = z.object({
  sortBy: z.enum(['name', 'createdAt']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});
export type ListSort = z.output<typeof listSortQuery>;

export const dateRangeQuery = z.object({
  date: isoDay.optional(),
  from: isoDay.optional(),
  to: isoDay.optional(),
  teamId: id.optional(),
});

// ---- Teams per day ----------------------------------------------------------
/** List of team rosters for one day; `employee` is a ref (live) or a full snapshot (history). */
const rosterListOf = <E extends z.ZodType<{ id: string }>>(employee: E) =>
  z
    .array(z.object({ slug, employees: z.array(employee) }))
    .superRefine((teams, ctx) => {
      const slugs = teams.map((t) => t.slug);
      if (new Set(slugs).size !== slugs.length) {
        ctx.addIssue({ code: 'custom', message: 'Equipe repetida na escala' });
      }
      const empIds = teams.flatMap((t) => t.employees.map((e) => e.id));
      if (new Set(empIds).size !== empIds.length) {
        ctx.addIssue({ code: 'custom', message: 'Um empregado só pode estar em uma equipe por dia' });
      }
    });

const rosterList = rosterListOf(z.object({ id }).loose());

export const teamDayEmployeesCreate = z.object({ date: isoDay, teams: rosterList });
/** PUT replaces the whole day; PATCH upserts only the teams listed. */
export const teamDayEmployeesUpdate = z.object({ teams: rosterList });
export const isoDayParam = isoDay;

// ---- Teams per day history ---------------------------------------------------
const historyRosterList = rosterListOf(employeeSnapshot);
export const teamDayEmployeesHistoryCreate = z.object({ date: isoDay, teams: historyRosterList });
/** PUT replaces the whole day; PATCH replaces only the teams listed (matched by slug). */
export const teamDayEmployeesHistoryUpdate = z.object({ teams: historyRosterList });

// ---- Closed months -----------------------------------------------------------
/** The month to close. */
export const closedMonthCreate = z.object({
  year: z.string().regex(/^\d{4}$/, 'Use o ano no formato YYYY'),
  month: z.string().regex(/^(0[1-9]|1[0-2])$/, 'Use o mês no formato MM (01 a 12)'),
});
