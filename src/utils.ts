import { Team, Task, Client, RecurrentTask, Weekday, Employee, ExclusionRule, TeamDayEmployees, AnyTask } from './types';
import { dateConfig } from './config/dateConfig';

// Employees assigned to a task (recurrent tasks have none of their own)
export function getTaskEmployees(t: AnyTask): Employee[] | undefined {
  return 'employees' in t ? t.employees : undefined;
}

// Check if a task is scheduled on a specific date, supporting recurrence.
// `exceptions` are exclusions tagged with their recurrentTaskId. An exclusion of a recurrent
// task also hides that day's substitution task: exclusion overrides substitution.
export function isTaskOnDate(t: AnyTask, dateStr: string, exceptions: ExclusionRule[] = []): boolean {
  const recurrentId = t.isSubstitutionTask ? t.recurrentTaskId : t.id;
  if (exceptions.some((exc) => (exc as any).recurrentTaskId === recurrentId && exc.date === dateStr)) {
    return false;
  }
  const rTask = t as RecurrentTask;
  if (rTask.exceptions?.exclusions && rTask.exceptions.exclusions.some((exc) => exc.date === dateStr)) {
    return false;
  }
  if (!rTask.isRecurrent) {
    return t.date === dateStr;
  }

  // On a substituted date the substitution task is rendered in place of the recurrent task
  if (rTask.exceptions?.substitutions?.some(sub => sub.date === dateStr)) {
    return false;
  }
  
  // Recurrence starts on or after the task's base creation/date
  if (dateStr < t.date) return false;

  // Recurrence ends after limiteDate or validUntil if specified
  const limitDate = rTask.limiteDate || rTask.validUntil;
  if (limitDate && dateStr > limitDate) return false;
  
  if (rTask.recurrenceType === 'semanal') {
    if (!rTask.recurrenceWeekdays || rTask.recurrenceWeekdays.length === 0) return false;
    const dateParts = dateStr.split('-').map(Number);
    const dayOfWeekIdx = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).getUTCDay();
    const WEEKDAYS_MAP = [
      Weekday.Sunday,
      Weekday.Monday,
      Weekday.Tuesday,
      Weekday.Wednesday,
      Weekday.Thursday,
      Weekday.Friday,
      Weekday.Saturday
    ];
    const dayOfWeek = WEEKDAYS_MAP[dayOfWeekIdx];
    return rTask.recurrenceWeekdays.includes(dayOfWeek);
  }
  
  if (rTask.recurrenceType === 'quinzenal') {
    const partsStart = t.date.split('-').map(Number);
    const partsCurrent = dateStr.split('-').map(Number);
    const dStart = Date.UTC(partsStart[0], partsStart[1] - 1, partsStart[2]);
    const dCurrent = Date.UTC(partsCurrent[0], partsCurrent[1] - 1, partsCurrent[2]);
    
    // Check difference in days
    const diffTime = dCurrent - dStart;
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays % 14 === 0;
  }
  
  if (rTask.recurrenceType === 'mensal') {
    const partsStart = t.date.split('-').map(Number);
    const partsCurrent = dateStr.split('-').map(Number);
    // Matches if it's the same day of the month as the start date
    return partsStart[2] === partsCurrent[2];
  }
  
  return false;
}

/**
 * Whether the recurrence's own schedule (start, frequency, weekdays, end date) falls on
 * `dateStr`, ignoring its exclusions and substitutions. Exclusions can only be on such a
 * date; a substitution on one takes that occurrence's place, elsewhere it is an additional day.
 */
export function isRecurrenceOccurrence(r: RecurrentTask, dateStr: string): boolean {
  return isTaskOnDate({ ...r, isRecurrent: true, exceptions: undefined }, dateStr);
}

/** Dates of the recurrence's exclusions that are not occurrences of it. */
export function exclusionsOffSchedule(r: RecurrentTask): string[] {
  return (r.exceptions?.exclusions ?? []).map((e) => e.date).filter((d) => !isRecurrenceOccurrence(r, d));
}

// Convert decimal hour (e.g. 8.5) to "08:30" format
export function formatHour(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const hStr = h.toString().padStart(2, '0');
  const mStr = m.toString().padStart(2, '0');
  return `${hStr}:${mStr}`;
}

// Convert "08:30" string to decimal hour (8.5)
// Generate list of 30-minute intervals between start and end (inclusive)
// 6 AM is 6.0, 7 PM is 19.0
export function getTimeSlots(start = 6, end = 19, step = 0.5): number[] {
  const slots: number[] = [];
  for (let t = start; t <= end - step; t += step) {
    slots.push(t);
  }
  return slots;
}

// Format YYYY-MM-DD date to a more friendly localized date e.g. "Quinta-feira, 28 de Maio"
export function formatFriendlyDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  // Using UTC to avoid local timezone shifts changing the configured day
  const date = new Date(Date.UTC(year, month - 1, day));
  
  const options: Intl.DateTimeFormatOptions = { 
    weekday: 'long', 
    day: 'numeric', 
    month: 'long',
    timeZone: 'UTC'
  };
  
  const formatted = date.toLocaleDateString('pt-BR', options);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

// Check if a task overlaps with any existing task on the same date for the given team
export function checkOverlaps<T extends AnyTask>(
  tasks: T[],
  teamId: string,
  date: string,
  startHour: number,
  duration: number,
  ignoreTaskId?: string,
  exceptions: ExclusionRule[] = []
): T | null {
  const endHour = startHour + duration;
  
  // Only check tasks assigned to the same team, on the same day, that are not the task itself
  const teamTasks = tasks.filter(t => 
    t.teamId === teamId && 
    isTaskOnDate(t, date, exceptions) && 
    t.id !== ignoreTaskId
  );

  for (const existingTask of teamTasks) {
    const existingEnd = existingTask.startHour + existingTask.duration;
    
    // Two tasks overlap if startA < endB AND startB < endA
    if (startHour < existingEnd && existingTask.startHour < endHour) {
      return existingTask;
    }
  }
  
  return null;
}

// Initial default teams
export const INITIAL_TEAMS: Team[] = [
  {
    id: 'team-1',
    name: 'Equipe 1',
    slug: 'equipe-1'
  },
  {
    id: 'team-2',
    name: 'Equipe 2',
    slug: 'equipe-2'
  },
  {
    id: 'team-3',
    name: 'Equipe 3',
    slug: 'equipe-3'
  },
  {
    id: 'team-4',
    name: 'Equipe 4',
    slug: 'equipe-4'
  },
  {
    id: 'team-5',
    name: 'Equipe 5',
    slug: 'equipe-5'
  },
  {
    id: 'team-6',
    name: 'Equipe 6',
    slug: 'equipe-6'
  },
  {
    id: 'team-7',
    name: 'Equipe 7',
    slug: 'equipe-7'
  },
  {
    id: 'team-8',
    name: 'Equipe 8',
    slug: 'equipe-8'
  },
  {
    id: 'team-9',
    name: 'Equipe 9',
    slug: 'equipe-9'
  },
  {
    id: 'team-10',
    name: 'Equipe 10',
    slug: 'equipe-10'
  }
];

export const INITIAL_CLIENTS: Client[] = [];

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_TASKS: AnyTask[] = [];

// Helper to get task color based on its recurrence type or single task.
// A substitution task takes the color of its recurrent task (`parent`).
export function getTaskColor(task: Task, parent?: RecurrentTask | null): 'slate' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'violet' | 'sky' | 'teal' | 'fuchsia' {
  const rTask = (task.isSubstitutionTask && parent ? parent : task) as RecurrentTask;
  if (!rTask.isRecurrent) {
    return 'sky'; // single task color
  }
  switch (rTask.recurrenceType) {
    case 'semanal':
      return 'emerald';
    case 'quinzenal':
      return 'rose';
    case 'mensal':
      return 'amber';
    default:
      return 'slate';
  }
}

// Color mapping for tasks
export const COLOR_CLASSES: Record<
  'slate' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'violet' | 'sky' | 'teal' | 'fuchsia',
  { bg: string; bgHover: string; border: string; accent: string }
> = {
  slate: {
    bg: 'bg-slate-50 text-slate-800 border-slate-200',
    bgHover: 'hover:bg-slate-100',
    border: 'border-slate-300',
    accent: 'bg-slate-500'
  },
  emerald: {
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    bgHover: 'hover:bg-emerald-100',
    border: 'border-emerald-300',
    accent: 'bg-emerald-500'
  },
  amber: {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    bgHover: 'hover:bg-amber-100',
    border: 'border-amber-300',
    accent: 'bg-amber-500'
  },
  rose: {
    bg: 'bg-rose-50 text-rose-800 border-rose-200',
    bgHover: 'hover:bg-rose-100',
    border: 'border-rose-300',
    accent: 'bg-rose-500'
  },
  indigo: {
    bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    bgHover: 'hover:bg-indigo-100',
    border: 'border-indigo-300',
    accent: 'bg-indigo-500'
  },
  violet: {
    bg: 'bg-violet-50 text-violet-800 border-violet-200',
    bgHover: 'hover:bg-violet-100',
    border: 'border-violet-300',
    accent: 'bg-violet-500'
  },
  sky: {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    bgHover: 'hover:bg-sky-100',
    border: 'border-sky-300',
    accent: 'bg-sky-500'
  },
  teal: {
    bg: 'bg-teal-50 text-teal-800 border-teal-200',
    bgHover: 'hover:bg-teal-100',
    border: 'border-teal-300',
    accent: 'bg-teal-500'
  },
  fuchsia: {
    bg: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
    bgHover: 'hover:bg-fuchsia-200',
    border: 'border-fuchsia-300',
    accent: 'bg-fuchsia-500'
  },
};

export const INITIAL_TEAM_DAY_EMPLOYEES: TeamDayEmployees[] = [
  {
    date: dateConfig.getDefaultDate(),
    teams: [
      {
        slug: 'equipe-1',
        employees: []
      },
      {
        slug: 'equipe-2',
        employees: []
      },
      {
        slug: 'equipe-3',
        employees: []
      },
      {
        slug: 'equipe-4',
        employees: []
      },
      {
        slug: 'equipe-5',
        employees: []
      },
      {
        slug: 'equipe-6',
        employees: []
      },
      {
        slug: 'equipe-7',
        employees: []
      },
      {
        slug: 'equipe-8',
        employees: []
      },
      {
        slug: 'equipe-9',
        employees: []
      },
      {
        slug: 'equipe-10',
        employees: []
      }
    ]
  }
];

// ID Generators for test builders
let taskIdCounter = 1;
let recurrentTaskIdCounter = 1;

export function buildTask(d?: Partial<Task>): Task {
  const nextId = () => `task-${taskIdCounter++}`;
  return {
    id: d?.id ?? nextId(),
    teamId: d?.teamId !== undefined ? d.teamId : 'team-1',
    date: d?.date ?? '2026-07-15',
    startHour: d?.startHour ?? 9,
    duration: d?.duration ?? 1.5,
    clientId: d?.clientId !== undefined ? d.clientId : 'client-1',
    clientNotes: d?.clientNotes ?? 'Test notes',
    isSubstitutionTask: d?.isSubstitutionTask,
    recurrentTaskId: d?.recurrentTaskId,
    originalDate: d?.originalDate,
    employees: d?.employees ?? [],
  };
}

export function buildRecurrentTask(d?: Partial<RecurrentTask>): RecurrentTask {
  const nextId = () => `recurrent-${recurrentTaskIdCounter++}`;
  const baseTask = buildTask(d);
  return {
    ...baseTask,
    id: d?.id ?? nextId(),
    isRecurrent: d?.isRecurrent ?? true,
    recurrenceType: d?.recurrenceType ?? 'semanal',
    recurrenceWeekdays: d?.recurrenceWeekdays ?? [Weekday.Monday],
    completedDates: d?.completedDates ?? [],
    limiteDate: d?.limiteDate,
    validUntil: d?.validUntil || d?.limiteDate,
    exceptions: d?.exceptions ?? { substitutions: [], exclusions: [] }
  };
}
