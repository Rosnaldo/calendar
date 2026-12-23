import 'server-only';
import { crudRoutes } from './crud';
import {
  clientRepo,
  employeeRepo,
  recurrentTaskRepo,
  taskHistoryRepo,
  taskRepo,
  teamRepo,
} from './repositories';
import * as v from './validation';

export const clientRoutes = crudRoutes(clientRepo, { create: v.clientCreate, update: v.clientUpdate, list: v.listSortQuery });
export const employeeRoutes = crudRoutes(employeeRepo, {
  create: v.employeeCreate,
  update: v.employeeUpdate,
  list: v.listSortQuery,
});
export const teamRoutes = crudRoutes(teamRepo, { create: v.teamCreate, update: v.teamUpdate });
export const taskRoutes = crudRoutes(taskRepo, { create: v.taskCreate, update: v.taskUpdate });
export const recurrentTaskRoutes = crudRoutes(recurrentTaskRepo, {
  create: v.recurrentTaskCreate,
  update: v.recurrentTaskUpdate,
});
export const taskHistoryRoutes = crudRoutes(taskHistoryRepo, {
  create: v.taskHistoryCreate,
  update: v.taskHistoryUpdate,
});
