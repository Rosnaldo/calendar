'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authClient } from '../lib/authClient';

interface GoogleLoginButtonProps {
  /** Page of this site opened after the login. */
  callbackURL: string;
  /**
   * Logs in through a separate window, keeping the current page (and its
   * unsaved changes) open.
   */
  inNewWindow?: boolean;
}

export default function GoogleLoginButton({ callbackURL, inNewWindow = false }: GoogleLoginButtonProps) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleClick = async () => {
    setError('');
    // Browsers only allow a new window right on the click, before any request.
    const popup = inNewWindow ? window.open('', 'login', 'width=500,height=650') : null;
    if (inNewWindow && !popup) {
      setError('O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error: failure } = await authClient.signIn.social({
        provider: 'google',
        callbackURL,
        errorCallbackURL: '/login',
        disableRedirect: true,
      });
      if (data?.url) {
        (popup ?? window).location.assign(data.url);
        // Without a new window, the page is leaving: keep the button disabled.
        if (popup) setSubmitting(false);
        return;
      }
      setError(
        failure?.status === 429
          ? 'Muitas tentativas. Aguarde alguns segundos e tente novamente.'
          : 'Não foi possível entrar. Tente novamente.',
      );
    } catch {
      setError('Sem conexão com o servidor. Tente novamente.');
    }
    popup?.close();
    setSubmitting(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition cursor-pointer"
      >
        {submitting ? <Loader2 className="animate-spin" size={18} /> : <GoogleLogo />}
        Entrar com Google
      </button>
      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
