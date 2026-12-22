import { relations } from 'drizzle-orm';
import { employees } from './employees';
import { recurrentTaskEmployees } from './recurrentTaskEmployees';
import { recurrentTasks } from './recurrentTasks';
import { taskEmployees } from './taskEmployees';
import { tasks } from './tasks';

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
