import { requireLogin } from '@/src/server/requireLogin';
import { employeeRoutes } from '@/src/server/routes';

export const GET = employeeRoutes.collection.GET;
export const POST = requireLogin(employeeRoutes.collection.POST);
