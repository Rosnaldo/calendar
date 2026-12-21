import { requireLogin } from '@/src/server/requireLogin';
import { recurrentTaskRoutes } from '@/src/server/routes';

export const GET = recurrentTaskRoutes.item.GET;
export const PATCH = requireLogin(recurrentTaskRoutes.item.PATCH);
export const DELETE = requireLogin(recurrentTaskRoutes.item.DELETE);
