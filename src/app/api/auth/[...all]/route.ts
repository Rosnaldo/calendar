import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/src/server/auth';

export const { GET, POST } = toNextJsHandler((req: Request) => getAuth().handler(req));
