import { requireLogin } from '@/src/server/requireLogin';
import { teamsPerDayRoutes } from '@/src/server/teamsPerDay';

export const GET = teamsPerDayRoutes.collection.GET;
export const POST = requireLogin(teamsPerDayRoutes.collection.POST);
