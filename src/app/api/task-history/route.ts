import { requireLogin } from '@/src/server/requireLogin';
import { taskHistoryRoutes } from '@/src/server/routes';

export const GET = taskHistoryRoutes.collection.GET;
export const POST = requireLogin(taskHistoryRoutes.collection.POST);
