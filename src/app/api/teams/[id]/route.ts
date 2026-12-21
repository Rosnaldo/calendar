import { requireLogin } from '@/src/server/requireLogin';
import { teamRoutes } from '@/src/server/routes';

export const GET = teamRoutes.item.GET;
export const PATCH = requireLogin(teamRoutes.item.PATCH);
export const DELETE = requireLogin(teamRoutes.item.DELETE);
