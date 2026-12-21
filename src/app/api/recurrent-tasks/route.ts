import { requireLogin } from '@/src/server/requireLogin';
import { recurrentTaskRoutes } from '@/src/server/routes';

export const GET = recurrentTaskRoutes.collection.GET;
export const POST = requireLogin(recurrentTaskRoutes.collection.POST);
