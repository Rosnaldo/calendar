import { requireLogin } from '@/src/server/requireLogin';
import { teamsPerDayHistoryRoutes } from '@/src/server/teamsPerDayHistory';

export const GET = teamsPerDayHistoryRoutes.collection.GET;
export const POST = requireLogin(teamsPerDayHistoryRoutes.collection.POST);
