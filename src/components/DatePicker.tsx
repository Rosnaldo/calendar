import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAppDayStore } from '../store/useAppDayStore';
import TodayTag from './TodayTag';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
  isDateSelectable?: (dateStr: string) => boolean;
  onOpenStateChange?: (isOpen: boolean) => void;
  disableMonthYearSelector?: boolean;
  initialViewDate?: string;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DAYS_OF_WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function DatePicker({ 
  value, 
  onChange, 
  disabled, 
  className = '', 
  fullWidth = false,
  isDateSelectable,
  onOpenStateChange,
  disableMonthYearSelector = false,
  initialViewDate
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  let contextValue: any = null;
  try {
    contextValue = useApp();
  } catch (e) {
    // ignore
  }
  const todayStr = contextValue?.TODAY_DATE || new Date().toISOString().split('T')[0];
  const appSelectedDate = useAppDayStore((state) => state.selectedDate);

  useEffect(() => {
    if (onOpenStateChange) {
      onOpenStateChange(isOpen);
    }
  }, [isOpen, onOpenStateChange]);
  
  // Initialize with selected date value from screen by default, falling back to current real date if empty.
  const [currentYear, setCurrentYear] = useState(() => {
    const activeVal = value || initialViewDate || appSelectedDate;
    if (activeVal) {
      const parts = activeVal.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        if (!isNaN(y)) return y;
      }
    }
    return new Date().getFullYear();
  });

  const [currentMonth, setCurrentMonth] = useState(() => {
    const activeVal = value || initialViewDate || appSelectedDate;
    if (activeVal) {
      const parts = activeVal.split('-');
      if (parts.length === 3) {
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(m)) return m;
      }
    }
    return new Date().getMonth();
  });

  const [showMonthYearSelector, setShowMonthYearSelector] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedMonthRef = useRef<HTMLButtonElement>(null);
  const selectedYearRef = useRef<HTMLButtonElement>(null);

  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom');

  // Compute a stable starting year for the picker options list based on the initial value or current year on mount.
  const [initialYear] = useState(() => {
    const activeVal = value || initialViewDate || appSelectedDate;
    if (activeVal) {
      const parts = activeVal.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        if (!isNaN(y)) return y;
      }
    }
    return new Date().getFullYear();
  });

  // Initialize from value, initialViewDate, or appSelectedDate
  useEffect(() => {
    const activeVal = value || initialViewDate || appSelectedDate;
    if (activeVal) {
      const parts = activeVal.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y) && !isNaN(m)) {
          setCurrentYear(y);
          setCurrentMonth(m);
        }
      }
    }
  }, [value, initialViewDate, appSelectedDate]);

  const updateCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const dropdownWidth = 256;
      const gap = 6;
      const margin = 8;
      const dropdownHeight = dropdownRef.current?.offsetHeight ?? 0;
      let top = rect.bottom + gap;
      let left = rect.right - dropdownWidth;
      let nextPlacement: 'bottom' | 'top' = 'bottom';

      // Flip above the button when there is not enough room below and more room above
      const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
      const spaceAbove = rect.top - gap - margin;
      if (dropdownHeight > spaceBelow && spaceAbove > spaceBelow) {
        top = Math.max(margin, rect.top - gap - dropdownHeight);
        nextPlacement = 'top';
      }

      // Keep within window bounds
      if (left < margin) {
        left = margin;
      }
      if (left + dropdownWidth > window.innerWidth - margin) {
        left = window.innerWidth - dropdownWidth - margin;
      }

      setCoords({ top, left });
      setPlacement(nextPlacement);

      // Direct DOM mutation to avoid React state-render delay during scroll/resize events
      if (dropdownRef.current) {
        dropdownRef.current.style.top = `${top}px`;
        dropdownRef.current.style.left = `${left}px`;
      }
    }
  };

  // Layout effect so the dropdown is measured and positioned before paint (no flash in the wrong spot)
  useLayoutEffect(() => {
    if (isOpen) {
      updateCoords();
    }
  }, [isOpen, showMonthYearSelector]);

  useEffect(() => {
    if (isOpen) {
      window.addEventListener('resize', updateCoords);
      window.addEventListener('scroll', updateCoords, true);
    }
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [isOpen]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedInsideButton = containerRef.current && containerRef.current.contains(target);
      const clickedInsideDropdown = dropdownRef.current && dropdownRef.current.contains(target);

      if (!clickedInsideButton && !clickedInsideDropdown) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Reset month-year selector when closed
  useEffect(() => {
    if (!isOpen) {
      setShowMonthYearSelector(false);
    }
  }, [isOpen]);

  // Center-scroll selected month & year into view when parallel list opens
  useEffect(() => {
    if (showMonthYearSelector) {
      const timer = setTimeout(() => {
        if (selectedMonthRef.current) {
          selectedMonthRef.current.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
        if (selectedYearRef.current) {
          selectedYearRef.current.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [showMonthYearSelector]);

  // Helper to format date to friendly display (DD/MM/YYYY)
  const getFriendlyDisplay = (dateStr: string) => {
    if (!dateStr) return 'Selecionar data';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const selectDay = (day: number) => {
    const formattedMonth = String(currentMonth + 1).padStart(2, '0');
    const formattedDay = String(day).padStart(2, '0');
    onChange(`${currentYear}-${formattedMonth}-${formattedDay}`);
    setIsOpen(false);
  };

  // Generate days for the current grid
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();

  // Trailing days of previous month
  const prevMonthDaysCount = new Date(currentYear, currentMonth, 0).getDate();
  const prevMonthDays = [];
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    prevMonthDays.push(prevMonthDaysCount - i);
  }

  // Days of current month
  const currentMonthDays = [];
  for (let i = 1; i <= daysInMonth; i++) {
    currentMonthDays.push(i);
  }

  // Leading days of next month to complete the grid (usually 42 cells total)
  const totalCells = 42;
  const remainingCells = totalCells - (prevMonthDays.length + currentMonthDays.length);
  const nextMonthDays = [];
  for (let i = 1; i <= remainingCells; i++) {
    nextMonthDays.push(i);
  }

  // Generate 81 years stable range: 40 years before and 40 years after initialYear
  const years = Array.from({ length: 81 }, (_, i) => (initialYear - 40) + i);

  return (
    <div ref={containerRef} className={`relative ${fullWidth ? 'w-full' : 'inline-block w-full sm:w-auto'} font-sans ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`${fullWidth ? 'w-full' : 'w-full sm:w-auto'} flex items-center justify-between gap-2.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-350 rounded-lg text-xs font-semibold text-slate-700 transition cursor-pointer hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-1.5">
          <Calendar size={14} className="text-slate-550" />
          {getFriendlyDisplay(value)}
        </span>
        <ChevronDown size={14} className="text-slate-400" />
      </button>

      {isOpen && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
          }}
          className={`z-[9999] w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 animate-in fade-in ${placement === 'top' ? 'slide-in-from-bottom-1' : 'slide-in-from-top-1'} duration-150`}
        >
          {showMonthYearSelector ? (
            /* Month and Year Selection Window with Parallel Scrolling Columns */
            <div className="flex flex-col h-full font-sans">
              <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-800">Mês e Ano</span>
                <button
                  type="button"
                  onClick={() => setShowMonthYearSelector(false)}
                  className="text-[11px] font-bold text-white bg-slate-800 hover:bg-slate-700 active:bg-slate-900 px-3 py-1 rounded-md transition cursor-pointer"
                >
                  Ok
                </button>
              </div>

              {/* Parallel scroll lists */}
              <div className="flex gap-2.5 h-48">
                {/* Months Column */}
                <div className="flex-1 overflow-y-auto no-scrollbar border border-slate-100 rounded-lg p-1 bg-slate-50/50">
                  {MONTHS.map((m, index) => {
                    const isSelected = index === currentMonth;
                    return (
                      <button
                        key={m}
                        ref={isSelected ? selectedMonthRef : null}
                        type="button"
                        onClick={() => setCurrentMonth(index)}
                        className={`w-full text-left py-1.5 px-2.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-800 text-white font-bold'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>

                {/* Years Column */}
                <div className="flex-1 overflow-y-auto no-scrollbar border border-slate-100 rounded-lg p-1 bg-slate-50/50">
                  {years.map((y) => {
                    const isSelected = y === currentYear;
                    return (
                      <button
                        key={y}
                        ref={isSelected ? selectedYearRef : null}
                        type="button"
                        onClick={() => setCurrentYear(y)}
                        className={`w-full text-center py-1.5 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-800 text-white font-bold'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Traditional Calendar Days Grid */
            <>
              {/* Calendar Header */}
              <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="flex items-center gap-1.5">
                  {disableMonthYearSelector ? (
                    <span className="px-2.5 py-1 text-xs font-bold text-slate-800 select-none uppercase tracking-wider">
                      {MONTHS[currentMonth]} {currentYear}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowMonthYearSelector(true);
                      }}
                      className="px-2 py-1 bg-transparent hover:bg-slate-100 active:bg-slate-200 border border-transparent rounded-md text-xs font-bold text-slate-800 transition cursor-pointer flex items-center gap-1 hover:scale-[1.02]"
                    >
                      {MONTHS[currentMonth]} {currentYear}
                      <ChevronDown size={11} className="text-slate-600" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Days of Week Header */}
              <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {DAYS_OF_WEEK.map((d) => (
                  <span key={d} className="text-[10px] font-bold text-slate-400 select-none w-full min-w-0">
                    {d}
                  </span>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {/* Trailing days */}
                {prevMonthDays.map((d, i) => (
                  <span
                    key={`prev-${i}`}
                    className="h-9 w-full min-w-0 text-center text-[11px] font-semibold text-slate-200 select-none flex items-center justify-center"
                  >
                    {d}
                  </span>
                ))}

                {/* Active days of month */}
                {currentMonthDays.map((d) => {
                  const formattedM = String(currentMonth + 1).padStart(2, '0');
                  const formattedD = String(d).padStart(2, '0');
                  const dateStr = `${currentYear}-${formattedM}-${formattedD}`;
                  const isValueSelected = value === dateStr;
                  const isAppSelected = appSelectedDate === dateStr;
                  const isSelected = isValueSelected || (!value && isAppSelected);
                  const isToday = todayStr === dateStr;
                  const isSelectable = isDateSelectable ? isDateSelectable(dateStr) : true;

                  return (
                    <button
                      key={`day-${d}`}
                      type="button"
                      disabled={!isSelectable}
                      onClick={() => isSelectable && selectDay(d)}
                      className={`h-9 w-full min-w-0 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition border relative ${
                        isSelected && isToday
                          ? 'bg-slate-900 text-white border-slate-900 font-extrabold cursor-pointer'
                          : isSelected
                          ? 'bg-slate-800 text-white border-slate-800 font-extrabold cursor-pointer'
                          : isAppSelected
                          ? 'bg-slate-100 text-slate-900 border-slate-400 font-extrabold cursor-pointer'
                          : isToday
                          ? 'text-slate-700 border-slate-50 font-bold hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 cursor-pointer'
                          : !isSelectable
                          ? 'text-slate-300 border-transparent cursor-not-allowed opacity-40 font-normal'
                          : 'text-slate-700 border-slate-50 hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 cursor-pointer'
                      }`}
                    >
                      <span className="text-[11px] leading-none z-10">{d}</span>
                      {isToday && (
                        <TodayTag isSelected={isSelected} className="z-10" />
                      )}
                    </button>
                  );
                })}

                {/* Leading days */}
                {nextMonthDays.map((d, i) => (
                  <span
                    key={`next-${i}`}
                    className="h-9 w-full min-w-0 text-center text-[11px] font-semibold text-slate-200 select-none flex items-center justify-center"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
