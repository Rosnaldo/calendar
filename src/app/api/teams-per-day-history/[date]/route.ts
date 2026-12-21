import { requireLogin } from '@/src/server/requireLogin';
import { teamsPerDayHistoryRoutes } from '@/src/server/teamsPerDayHistory';

export const GET = teamsPerDayHistoryRoutes.item.GET;
export const PUT = requireLogin(teamsPerDayHistoryRoutes.item.PUT);
export const PATCH = requireLogin(teamsPerDayHistoryRoutes.item.PATCH);
export const DELETE = requireLogin(teamsPerDayHistoryRoutes.item.DELETE);
