import { closeDay } from '@/src/server/closeDay';
import { handle, HttpError } from '@/src/server/http';
import { dayIn, previousDay } from '@/src/lib/dayClosing';

/** Business time zone: "yesterday" is computed here, not in the server's UTC. */
const TIME_ZONE = process.env.APP_TIME_ZONE || 'America/Sao_Paulo';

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

  const result = await closeDay(previousDay(dayIn(TIME_ZONE)));
  console.log('[cron/close-day]', JSON.stringify(result));
  return Response.json(result);
});
