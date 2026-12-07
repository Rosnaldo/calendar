import { CalendarDays } from 'lucide-react';

export default function TeamCalendarHeader() {
  return (
    <div className="flex items-center gap-3" id="team-calendar-header">
      <div className="p-2.5 bg-slate-800 text-white rounded-xl shadow-inner animate-in fade-in zoom-in-90 duration-200">
        <CalendarDays className="h-5 w-5" />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold text-slate-900 tracking-tight font-sans">
            Calendário de Equipes
          </h1>
        </div>
      </div>
    </div>
  );
}
