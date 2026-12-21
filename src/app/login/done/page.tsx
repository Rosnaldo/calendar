'use client';

import { useEffect } from 'react';
import { LOGIN_CHANNEL } from '../../../lib/session';

/** End of a login made in a separate window: tells the page waiting for it. */
export default function LoginDonePage() {
  useEffect(() => {
    const channel = new BroadcastChannel(LOGIN_CHANNEL);
    channel.postMessage('done');
    channel.close();
    window.close();
  }, []);

  // Seen only if the browser does not let the window close itself.
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans flex items-center justify-center p-4">
      <p className="text-sm font-semibold">Login concluído. Você já pode fechar esta janela.</p>
    </main>
  );
}
