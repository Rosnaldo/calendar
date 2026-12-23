'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Users, Briefcase, Lock } from 'lucide-react';
import AuthButton from './AuthButton';

const NAV_ITEMS = [
  { href: '/', id: 'nav-link-calendar', label: 'Calendário', Icon: CalendarDays },
  { href: '/clients', id: 'nav-link-clients', label: 'Clientes', Icon: Users },
  { href: '/employees', id: 'nav-link-employees', label: 'Empregados', Icon: Briefcase },
  { href: '/close-month', id: 'nav-link-close-month', label: 'Fechamento', Icon: Lock },
];

export default function Header() {
  const pathname = usePathname();
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40" id="app-header">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-center gap-2">
        {/* Same width as the right side, to keep the tabs centered */}
        <div className="hidden sm:block flex-1" />

        {/* Clean Centralized Tab Switcher */}
        <nav className="flex bg-slate-100/80 p-1 rounded-xl gap-1 border border-slate-200/40 select-none self-center">
          {NAV_ITEMS.map(({ href, id, label, Icon }) => {
            const isActive = href === '/' ? pathname === '/' : pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                id={id}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-800 shadow-sm border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={14} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="sm:flex-1 flex justify-end">
          <AuthButton />
        </div>
      </div>
    </header>
  );
}
