import { requireLogin } from '@/src/server/requireLogin';
import { taskRoutes } from '@/src/server/routes';

export const GET = taskRoutes.collection.GET;
export const POST = requireLogin(taskRoutes.collection.POST);
