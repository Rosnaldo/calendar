import { requireLogin } from '@/src/server/requireLogin';
import { teamRoutes } from '@/src/server/routes';

export const GET = teamRoutes.collection.GET;
export const POST = requireLogin(teamRoutes.collection.POST);
