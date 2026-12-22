import { loadEnvConfig } from '@next/env';
import { defineConfig } from 'drizzle-kit';

// Same .env / .env.local loading as Next.js.
loadEnvConfig(process.cwd());

// Migrations need a direct connection; Neon's Vercel integration provides it as
// DATABASE_URL_UNPOOLED. Locally both point at the Docker database.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url },
});
