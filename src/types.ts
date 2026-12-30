export enum Weekday {
  Sunday = 'Sunday',
  Monday = 'Monday',
  Tuesday = 'Tuesday',
  Wednesday = 'Wednesday',
  Thursday = 'Thursday',
  Friday = 'Friday',
  Saturday = 'Saturday'
}

/** What the user did on the calendar that opened the "single or recurrent?" modal. */
export enum TaskChoiceAction {
  /** Moved a card */
  Move = 'move',
  /** Resized a card */
  Resize = 'resize',
  /** Clicked (or dragged over) an empty cell */
  Create = 'create',
  /** Clicked a card */
  Edit = 'edit',
}

export interface Team {
  id: string;
  name: string;
  slug: string;
}

export interface TeamDayEmployees {
  date: Date | string;
  teams: {
    slug: string;
    employees: Employee[];
  }[];
}

export interface TeamDayEmployeesHistory {
  date: string;
  teams: {
    slug: string;
    employees: Employee[];
  }[];
}

export interface Client {
  id: string;
  name: string;
  address?: string;
  addressComplement?: string;
  phone?: string;
  email?: string;
  /** ISO 8601, set by the server: missing on one not saved yet. */
  createdAt?: string;
}

export interface Employee {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  /** ISO 8601, set by the server: missing on one not saved yet. */
  createdAt?: string;
}

export interface Task {
  id: string;
  teamId: string | null; // null if unassigned/backlog
  date: string; // format YYYY-MM-DD
  startHour: number; // float representing hours since midnight, e.g. 8.5 for 08:30
  duration: number; // float representing duration in hours, e.g. 1.5 for 1 hour 30 mins
  clientId?: string | null;
  clientNotes?: string;
  isSubstitutionTask?: boolean;
  recurrentTaskId?: string;
  originalDate?: string; // substitution tasks: the date of their rule
  isRecurrent?: boolean;
  employees: Employee[];
}

/**
 * A task of a closed day. Frozen: it keeps a copy of its client (`client`) and of
 * who worked (`employees`), not references, so later edits or deletions don't change it.
 */
export interface TaskHistory extends Omit<Task, 'clientId'> {
  client?: Client | null;
  isRecurrent?: boolean;
  recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
}

/**
 * A day of a recurrent task served by its own substitution task (`taskId`), with its own
 * hours, team, client and notes. Independent of the recurrence's schedule: on a day the
 * recurrence occurs on, the substitution task takes that occurrence's place; on any other day,
 * it is an additional day of the recurrence.
 */
export interface SubstitutionRule {
  id: string;
  taskId?: string;
  date: string; // format YYYY-MM-DD
}

export interface RecurrentTask extends Omit<Task, 'employees'> {
  isRecurrent?: boolean;
  recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
  recurrenceWeekdays?: Weekday[]; // representing selected days using Weekday enum
  completedDates?: string[]; // dates of completed instances
  validUntil?: string; // date limit for the recurrence (YYYY-MM-DD)
  employees?: Employee[]; // usually resolved per day from the team's members
  /**
   * First day the recurrence applies (YYYY-MM-DD). `date`, the service date, only sets its
   * pattern (which weeks or day of the month): editing it from a day on moves `startFrom`.
   */
  startFrom?: string;
  endAt?: string; // last day the recurrence applies (YYYY-MM-DD)
  exceptions?: {
    substitutions?: SubstitutionRule[];
    exclusions?: ExclusionRule[];
  };
}

export type AnyTask = Task | RecurrentTask;

export interface ExclusionRule {
  id: string;
  date: string; // format YYYY-MM-DD
}

export interface ToastLog {
  id: string;
  type: 'error' | 'success' | 'info';
  title: string;
  description: string;
  timestamp: string; // ISO 8601 string or formatted string
}


/**
 * A closed month: its days are frozen in history (tasks and rosters). A month
 * without one is open, and holds only live tasks, recurrences and rosters.
 */
export interface ClosedMonth {
  id: string;
  /** YYYY */
  year: string;
  /** MM, 01 to 12 */
  month: string;
}
