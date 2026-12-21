import 'server-only';
import { dayIn } from '../lib/dayClosing';

/** Today (YYYY-MM-DD) in the business time zone, not in the server's UTC. */
export const businessToday = () => dayIn(process.env.APP_TIME_ZONE || 'America/Sao_Paulo');
