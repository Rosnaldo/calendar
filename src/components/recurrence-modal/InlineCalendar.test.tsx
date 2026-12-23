import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { CalendarGrid } from './InlineCalendar';
import type { Task } from '../../types';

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
