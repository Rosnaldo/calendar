'use client';

import GoogleLoginButton from '../../components/GoogleLoginButton';

function errorMessage(code: string) {
  if (code === 'signup_disabled') {
    return 'Esta conta Google não tem acesso. Entre com outra conta ou peça a autorização do seu e-mail.';
  }
  if (code === 'access_denied') return 'Login cancelado.';
  return 'Não foi possível entrar. Tente novamente.';
}

export default function LoginScreen({ error }: { error?: string }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 w-full max-w-sm p-6">
        <h1 className="text-lg font-bold text-slate-900 mb-5">Entrar</h1>
        {error && (
          <p role="alert" className="mb-4 text-xs font-semibold text-rose-600">
            {errorMessage(error)}
          </p>
        )}
        <GoogleLoginButton callbackURL="/" />
      </div>
    </main>
  );
}
