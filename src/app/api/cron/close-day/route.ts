import { businessToday } from '@/src/server/businessDay';
import { closeDay } from '@/src/server/closeDay';
import { handle, HttpError } from '@/src/server/http';
import { previousDay } from '@/src/lib/dayClosing';

/**
 * Daily job (vercel.json → crons): moves the day right before today to history.
 * Vercel calls it with `Authorization: Bearer $CRON_SECRET`.
 */
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new HttpError(500, 'CRON_SECRET não configurado');
  }
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    throw new HttpError(401, 'Não autorizado');
  }

  const result = await closeDay(previousDay(businessToday()));
  console.log('[cron/close-day]', JSON.stringify(result));
  return Response.json(result);
});
