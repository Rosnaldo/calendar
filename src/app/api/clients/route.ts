import { requireLogin } from '@/src/server/requireLogin';
import { clientRoutes } from '@/src/server/routes';

export const GET = clientRoutes.collection.GET;
export const POST = requireLogin(clientRoutes.collection.POST);
