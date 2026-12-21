import { requireLogin } from '@/src/server/requireLogin';
import { employeeRoutes } from '@/src/server/routes';

export const GET = employeeRoutes.item.GET;
export const PATCH = requireLogin(employeeRoutes.item.PATCH);
export const DELETE = requireLogin(employeeRoutes.item.DELETE);
