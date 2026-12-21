import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { readSession } from '../../server/auth';
import LoginScreen from './LoginScreen';

export default async function LoginPage() {
  if (await readSession(await headers())) redirect('/');
  return <LoginScreen />;
}
