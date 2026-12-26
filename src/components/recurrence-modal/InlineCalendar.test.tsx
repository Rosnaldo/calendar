import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { CalendarGrid } from './InlineCalendar';
import { Weekday, type RecurrentTask, type Task } from '../../types';

const task = { id: 't1', teamId: null, date: '2025-11-03', startHour: 8, duration: 2, employees: [] } as Task;

// The month a caller stores, as the tooltip and the modal steps do.
function Navigable({ year, month }: { year: number; month: number }) {
  const [shown, setShown] = React.useState({ year, month });
  return (
    <CalendarGrid
      year={shown.year}
      month={shown.month}
      onMonthChange={(y, m) => setShown({ year: y, month: m })}
      mode="preview"
      task={task}
    />
  );
}

// StrictMode runs state updaters twice, as React does in dev.
const renderAt = (year: number, month: number) =>
  render(
    <React.StrictMode>
      <Navigable year={year} month={month} />
    </React.StrictMode>,
  );

describe('CalendarGrid: navegação entre meses', () => {
  it('de dezembro de 2025 vai para janeiro de 2026, e volta', () => {
    renderAt(2025, 11);
    expect(screen.getByText(/2025/)).toHaveTextContent(/dezembro 2025/i);
    fireEvent.click(screen.getByTitle('Próximo mês'));
    expect(screen.getByText(/2026/)).toHaveTextContent(/janeiro 2026/i);
    fireEvent.click(screen.getByTitle('Mês anterior'));
    expect(screen.getByText(/2025/)).toHaveTextContent(/dezembro 2025/i);
  });

  it('de janeiro de 2026 volta para dezembro de 2025', () => {
    renderAt(2026, 0);
    fireEvent.click(screen.getByTitle('Mês anterior'));
    expect(screen.getByText(/2025/)).toHaveTextContent(/dezembro 2025/i);
  });
});

describe.each(['preview', 'exclusion'] as const)('CalendarGrid (%s): substituições', (mode) => {
  it('só mostra em azul as que não seguem o padrão da recorrência, mesmo antes do início dela', () => {
    // Created on 26/12 and edited on 02/01: it starts there, and the days before are substitutions
    const recurrence = {
      ...task, date: '2027-01-02', isRecurrent: true, recurrenceType: 'semanal',
      recurrenceWeekdays: [Weekday.Tuesday, Weekday.Wednesday, Weekday.Saturday],
    } as RecurrentTask;
    render(
      <CalendarGrid
        year={2026}
        month={11}
        onMonthChange={() => {}}
        mode={mode}
        task={recurrence}
        substitutions={['2026-12-26', '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-05']}
      />,
    );
    const day = (d: string) => screen.getByTitle(new RegExp(`^${d}( |$)`));
    for (const d of ['26/12/2026', '29/12/2026', '30/12/2026', '5/1/2027']) expect(day(d)).toHaveClass('bg-slate-800');
    expect(day('28/12/2026')).toHaveClass('bg-sky-500'); // a Monday
    expect(day('23/12/2026')).not.toHaveClass('bg-slate-800'); // follows the pattern, but has no card
  });
});
