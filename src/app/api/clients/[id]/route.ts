import { requireLogin } from '@/src/server/requireLogin';
import { clientRoutes } from '@/src/server/routes';

export const GET = clientRoutes.item.GET;
export const PATCH = requireLogin(clientRoutes.item.PATCH);
export const DELETE = requireLogin(clientRoutes.item.DELETE);
