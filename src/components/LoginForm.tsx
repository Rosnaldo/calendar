'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authClient } from '../lib/authClient';

function errorMessage(status: number) {
  if (status === 401 || status === 400) return 'E-mail ou senha incorretos.';
  if (status === 429) return 'Muitas tentativas. Aguarde alguns segundos e tente novamente.';
  return 'Não foi possível entrar. Tente novamente.';
}

const inputClass =
  'w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500';

export default function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError('');
    setSubmitting(true);
    try {
      const result = await authClient.signIn.email({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      });
      if (!result.error) return onSuccess();
      setError(errorMessage(result.error.status));
    } catch {
      setError('Sem conexão com o servidor. Tente novamente.');
    }
    setSubmitting(false);
  };

  // method="post" keeps the password out of the URL if submitted before hydration.
  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600">
        E-mail
        <input name="email" type="email" autoComplete="username" required autoFocus className={inputClass} />
      </label>
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600">
        Senha
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer"
      >
        {submitting && <Loader2 className="animate-spin" size={14} />}
        Entrar
      </button>
    </form>
  );
}
