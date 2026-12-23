import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Loader2, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { refetchCollections } from '../app/DataLoader';
import { dateConfig } from '../config/dateConfig';
import { apiSend } from '../lib/api';
import { formatMonth, listOpenMonths, monthDays, monthKey } from '../lib/closedMonths';
import { useCanEdit } from '../lib/session';
import { hasPendingChanges } from '../store/sync';
import { useClosedMonthStore } from '../store/useClosedMonthStore';
import { useTaskStore } from '../store/useTaskStore';
import type { ClosedMonth } from '../types';
import { isTaskOnDate } from '../utils';

/** Live collections a closing changes on the server: their pending changes must be saved first. */
const LIVE_CHANGES = ['tasks', 'recurrent-tasks', 'team-day-employees'];
/** Everything a closing changes on the server, reloaded once it is done. */
const CLOSING_CHANGES = ['closed-months', ...LIVE_CHANGES, 'task-history', 'team-day-employees-history'];

interface CloseMonthResult {
  closedMonth: ClosedMonth;
  historyTasks: number;
  deletedTasks: number;
  rosterDays: number;
  movedRecurrences: number;
  deletedRecurrences: number;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The months not closed yet, oldest first. Closing one moves its days to
 * history: the calendar then shows them read-only. Months are closed in order.
 */
export default function CloseMonthPage() {
  const canEdit = useCanEdit();
  const queryClient = useQueryClient();
  const { addToast, exceptRecurrentTasks } = useApp();
  const closedMonths = useClosedMonthStore((s) => s.closedMonths);
  const closedKeys = useClosedMonthStore((s) => s.closedKeys);
  const tasks = useTaskStore((s) => s.tasks);
  const recurrentTasks = useTaskStore((s) => s.recurrentTasks);

  const [confirming, setConfirming] = React.useState<string | null>(null);
  const [closing, setClosing] = React.useState<string | null>(null);

  // The real current month (the calendar's "today" skips closed months)
  const currentMonth = monthKey(dateConfig.getDefaultDate());
  const openMonths = listOpenMonths({
    closed: closedKeys,
    liveDates: [...tasks.map((t) => t.date), ...recurrentTasks.map((r) => r.date)],
    currentMonth,
  });
  const lastClosed = closedMonths.at(-1);

  /** One-off tasks and recurrence occurrences of a month, which its closing moves to history. */
  const countsOf = (key: string) => {
    const { days } = monthDays(key);
    const oneOff = tasks.filter((t) => monthKey(t.date) === key && isTaskOnDate(t, t.date, exceptRecurrentTasks)).length;
    const occurrences = days.reduce((n, day) => n + recurrentTasks.filter((r) => isTaskOnDate(r, day)).length, 0);
    return { oneOff, occurrences };
  };

  const close = async (key: string) => {
    if (LIVE_CHANGES.some((name) => hasPendingChanges(name))) {
      addToast('warning', 'Alterações sendo salvas', 'Aguarde as últimas alterações serem salvas e tente de novo.');
      return;
    }
    setClosing(key);
    try {
      const result = await apiSend<CloseMonthResult>('POST', '/api/closed-months', {
        year: key.slice(0, 4),
        month: key.slice(5, 7),
      });
      await refetchCollections(queryClient, CLOSING_CHANGES);
      const parts = [
        `${result.historyTasks} tarefa(s) no histórico`,
        result.movedRecurrences ? `${result.movedRecurrences} recorrência(s) seguem após o mês` : '',
        result.deletedRecurrences ? `${result.deletedRecurrences} recorrência(s) encerrada(s)` : '',
      ].filter(Boolean);
      addToast('success', 'Mês Fechado', `${capitalize(formatMonth(key))}: ${parts.join(', ')}.`);
    } catch (err) {
      addToast('error', 'Mês não fechado', err instanceof Error ? err.message : String(err));
    } finally {
      setClosing(null);
      setConfirming(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden flex flex-col p-6">
        <div className="flex flex-col gap-1 mb-6 border-b border-slate-100 pb-5">
          <h3 className="text-base font-bold text-slate-900 tracking-tight font-sans">Fechamento de Mês</h3>
          {lastClosed && (
            <p id="last-closed-month" className="text-[11px] text-slate-400 font-sans mt-1 flex items-center gap-1">
              <Lock size={11} /> Último mês fechado: {capitalize(formatMonth(monthKey(lastClosed)))}
            </p>
          )}
        </div>

        {openMonths.length === 0 ? (
          <p id="no-open-months" className="text-xs text-slate-400 italic text-center py-8">
            Nenhum mês aberto para fechar.
          </p>
        ) : (
          <ul id="open-months-list" className="divide-y divide-slate-100">
            {openMonths.map((key, idx) => {
              const { oneOff, occurrences } = countsOf(key);
              const isNext = idx === 0;
              const isCurrent = key === currentMonth;
              return (
                <li
                  key={key}
                  id={`open-month-${key}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CalendarCheck size={18} className={isNext ? 'text-slate-700 shrink-0' : 'text-slate-300 shrink-0'} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-800 font-sans">
                        {capitalize(formatMonth(key))}
                        {isCurrent && (
                          <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-amber-600">
                            Em andamento
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 font-sans">
                        {oneOff} tarefa(s) única(s) · {occurrences} ocorrência(s) de recorrências
                      </p>
                    </div>
                  </div>

                  {canEdit &&
                    (isNext ? (
                      confirming === key ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-rose-600 font-semibold">
                            {isCurrent ? 'O mês ainda não acabou. Fechar mesmo assim?' : 'Tem certeza?'}
                          </span>
                          <button
                            type="button"
                            disabled={!!closing}
                            onClick={() => setConfirming(null)}
                            className="px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                          <button
                            id={`confirm-close-month-${key}`}
                            type="button"
                            disabled={!!closing}
                            onClick={() => void close(key)}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-70"
                          >
                            {closing === key && <Loader2 size={12} className="animate-spin" />}
                            Fechar mês
                          </button>
                        </div>
                      ) : (
                        <button
                          id={`close-month-${key}`}
                          type="button"
                          onClick={() => setConfirming(key)}
                          className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-sm shrink-0"
                        >
                          <Lock size={13} />
                          Fechar mês
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-400 font-sans shrink-0">
                        Feche antes {formatMonth(openMonths[idx - 1])}
                      </span>
                    ))}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
