'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Users, Briefcase } from 'lucide-react';
import TeamCalendarHeader from './TeamCalendarHeader';

const NAV_ITEMS = [
  { href: '/', id: 'nav-link-calendar', label: 'Calendário', Icon: CalendarDays },
  { href: '/clients', id: 'nav-link-clients', label: 'Clientes', Icon: Users },
  { href: '/employees', id: 'nav-link-employees', label: 'Empregados', Icon: Briefcase },
];

export default function Header() {
  const pathname = usePathname();
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40" id="app-header">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        
        {/* Logo Brand titles */}
        <TeamCalendarHeader />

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

        <div className="flex items-center gap-2.5"></div>
      </div>
    </header>
  );
}
