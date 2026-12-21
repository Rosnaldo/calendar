import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { readSession } from '../../server/auth';
import LoginScreen from './LoginScreen';

/** Google logins that fail come back here with `?error=<code>`. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  if (await readSession(await headers())) redirect('/');
  const { error } = await searchParams;
  return <LoginScreen error={Array.isArray(error) ? error[0] : error} />;
}
