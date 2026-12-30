import React from 'react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import InlineCalendar from './InlineCalendar';
import RecurrenceLegend from './RecurrenceLegend';

const StepExcecoes: React.FC = () => {
  const {
    exclusaoYear,
    setExclusaoYear,
    exclusaoMonth,
    setExclusaoMonth,
  } = useRecurrenceModal();
  const { toggleExceptionDay } = useRecurrence();
  return (
    <div id="step-excecoes-container" className="space-y-4 animate-in fade-in duration-200 pb-32">
      {/* EXCLUSÃO (CANCELAMENTO): substitutions are made only from "edit this occurrence" on the calendar */}
      <div id="exclusao-section" className="pt-4 pb-4">
        {/* Embedded Interactive Exclusion Calendar */}
        <div id="exclusao-calendar-wrapper" className="w-64 mx-auto">
          <InlineCalendar
            year={exclusaoYear}
            month={exclusaoMonth}
            onMonthChange={(y, m) => {
              setExclusaoYear(y);
              setExclusaoMonth(m);
            }}
            mode="exclusion"
            onDayClick={toggleExceptionDay}
          />

          <RecurrenceLegend />
        </div>
      </div>
    </div>
  );
};

export default StepExcecoes;
