import { useEffect } from 'react';
import { authClient } from '../lib/authClient';
import { LOGIN_CHANNEL, loggedInAgain, useSession } from '../lib/session';
import GoogleLoginButton from './GoogleLoginButton';

/**
 * Login over the current page when the session expires. It cannot be dismissed:
 * unsaved changes are waiting for the new session.
 */
export default function SessionExpiredModal() {
  const expired = useSession((s) => s.expired);

  // The login happens in another window, which announces when it is done
  // (/login/done). Coming back to this one also checks, in case it could not.
  useEffect(() => {
    if (!expired) return;
    const check = () =>
      authClient
        .getSession()
        .then(({ data }) => data && loggedInAgain())
        .catch(() => {});
    const channel = new BroadcastChannel(LOGIN_CHANNEL);
    channel.onmessage = check;
    window.addEventListener('focus', check);
    return () => {
      channel.close();
      window.removeEventListener('focus', check);
    };
  }, [expired]);

  if (!expired) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-[10000] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-expired-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6"
      >
        <h2 id="session-expired-title" className="text-sm font-bold text-slate-900">
          Sua sessão expirou
        </h2>
        <p className="mt-1 mb-5 text-xs text-slate-500">
          Entre novamente para continuar. Suas alterações serão salvas em seguida.
        </p>
        <GoogleLoginButton callbackURL="/login/done" inNewWindow />
      </div>
    </div>
  );
}
