const ITEMS = [
  { id: 'legend-scheduled', label: 'Agendado', className: 'bg-slate-800 border-slate-900' },
  { id: 'legend-cancelled', label: 'Cancelado', className: 'bg-rose-500 border-rose-600' },
  { id: 'legend-addition', label: 'Adicional', className: 'bg-sky-500 border-sky-600' },
];

/** Colors of the days on the recurrence's calendars. */
export default function RecurrenceLegend() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium font-sans mt-2 mb-1">
      {ITEMS.map(({ id, label, className }) => (
        <div key={id} id={id} className="flex items-center gap-1">
          <div className={`w-2 h-2 rounded-full border ${className}`} />
          <span className="text-slate-500">{label}</span>
        </div>
      ))}
    </div>
  );
}
