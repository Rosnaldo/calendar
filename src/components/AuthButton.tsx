import { useState } from 'react';
import Link from 'next/link';
import { LogIn, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { authClient } from '../lib/authClient';
import { useSession } from '../lib/session';
import { flushNow } from '../store/sync';

const className =
  'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-60 transition cursor-pointer';

/** "Entrar" for visitors, who can only view, and "Sair" for logged-in users. */
export default function AuthButton() {
  const { addToast } = useApp();
  const loggedIn = useSession((s) => s.loggedIn);
  const [leaving, setLeaving] = useState(false);

  const handleLogout = async () => {
    setLeaving(true);
    try {
      // Changes are saved with a delay: send the pending ones while logged in.
      await flushNow();
      const { error } = await authClient.signOut();
      if (error) throw error;
      useSession.setState({ loggedIn: false });
    } catch {
      addToast('error', 'Erro ao sair', 'Não foi possível encerrar a sessão. Tente novamente.');
    }
    setLeaving(false);
  };

  if (loggedIn === undefined) return null;
  if (!loggedIn) {
    return (
      <Link href="/login" className={className}>
        <LogIn size={14} />
        Entrar
      </Link>
    );
  }
  return (
    <button type="button" onClick={handleLogout} disabled={leaving} className={className}>
      <LogOut size={14} />
      Sair
    </button>
  );
}
