'use client';

import LoginForm from '../../components/LoginForm';

export default function LoginScreen() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 w-full max-w-sm p-6">
        <h1 className="text-lg font-bold text-slate-900 mb-5">Entrar</h1>
        <LoginForm onSuccess={() => window.location.assign('/')} />
      </div>
    </main>
  );
}
