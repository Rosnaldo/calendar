import { requireLogin } from '@/src/server/requireLogin';
import { teamsPerDayRoutes } from '@/src/server/teamsPerDay';

export const GET = teamsPerDayRoutes.item.GET;
export const PUT = requireLogin(teamsPerDayRoutes.item.PUT);
export const PATCH = requireLogin(teamsPerDayRoutes.item.PATCH);
export const DELETE = requireLogin(teamsPerDayRoutes.item.DELETE);
