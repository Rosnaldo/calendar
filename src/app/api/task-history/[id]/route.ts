import { requireLogin } from '@/src/server/requireLogin';
import { taskHistoryRoutes } from '@/src/server/routes';

export const GET = taskHistoryRoutes.item.GET;
export const PATCH = requireLogin(taskHistoryRoutes.item.PATCH);
export const DELETE = requireLogin(taskHistoryRoutes.item.DELETE);
