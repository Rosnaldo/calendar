import { requireLogin } from '@/src/server/requireLogin';
import { taskRoutes } from '@/src/server/routes';

export const GET = taskRoutes.item.GET;
export const PATCH = requireLogin(taskRoutes.item.PATCH);
export const DELETE = requireLogin(taskRoutes.item.DELETE);
