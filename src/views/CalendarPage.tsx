import React from 'react';
import { createPortal } from 'react-dom';
import { CalendarProvider, useCalendar } from '../context/CalendarContext';
import { TaskProvider, useTask } from '../context/TaskContext';
import { TaskModalProvider, useTaskModal } from '../context/TaskModalContext';
import { TeamProvider, useOptionalTeam, useTeam } from '../context/TeamContext';
import DatePicker from '../components/DatePicker';
import TaskChoiceModal from '../components/TaskChoiceModal';
import {
  Plus,
  Palette,
  ChevronLeft,
  ChevronRight,
  Repeat,
  ChevronDown,
  Printer,
} from 'lucide-react';
import { useCanEdit } from '../lib/session';
import { dateConfig } from '../config/dateConfig';
import {
  getTimeSlots,
  formatHour,
  formatFriendlyDate,
  COLOR_CLASSES,
  getTaskColor,
  additionalDays,
} from '../utils';
import { clientOfTask } from '../lib/clientSnapshot';
import { Task, TeamDayEmployees, Employee, RecurrentTask, AnyTask, TaskChoiceAction } from '../types';
import { CalendarGrid } from '../components/recurrence-modal/InlineCalendar';
import { useCreateDrag } from '../hooks/useCreateDrag';
import { useDragScroll } from '../hooks/useDragScroll';
import { useClosedMonthStore } from '../store/useClosedMonthStore';
import { useTaskStore } from '../store/useTaskStore';
import { useClientStore } from '../store/useClientStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useApp } from '../context/AppContext';
import { generateCalendarPdf } from '../utils/pdfGenerator';

// Modals
import TaskModal from '../components/recurrence-modal/TaskModal';
import SingleTaskModal from '../components/SingleTaskModal';
import TeamMembersModal from '../components/TeamMembersModal';
import TaskSummary from '../components/TaskSummary';

// Calculates column positions and total columns count for overlapping tasks
export function computeTaskLayouts(tasksList: Task[]): Record<string, { colIdx: number; totalCols: number }> {
  const layouts: Record<string, { colIdx: number; totalCols: number }> = {};

  // Group tasks by teamId (only single / non-recurrent tasks for the day have teamId here)
  const tasksByTeam: Record<string, Task[]> = {};
  for (const t of tasksList) {
    if (t.teamId) {
      if (!tasksByTeam[t.teamId]) {
        tasksByTeam[t.teamId] = [];
      }
      tasksByTeam[t.teamId].push(t);
    }
  }

  // Process each team's tasks
  for (const teamId in tasksByTeam) {
    const teamTasks = tasksByTeam[teamId];
    
    // Sort by start hour, then duration (descending to put larger tasks first)
    const sorted = [...teamTasks].sort((a, b) => {
      if (a.startHour !== b.startHour) {
        return a.startHour - b.startHour;
      }
      return b.duration - a.duration;
    });

    // Group into clusters of overlapping tasks
    const clusters: Task[][] = [];
    let currentCluster: Task[] = [];
    let maxEnd = 0;

    for (const task of sorted) {
      const start = task.startHour;
      const end = task.startHour + task.duration;

      if (currentCluster.length === 0) {
        currentCluster.push(task);
        maxEnd = end;
      } else if (start < maxEnd) {
        currentCluster.push(task);
        maxEnd = Math.max(maxEnd, end);
      } else {
        clusters.push(currentCluster);
        currentCluster = [task];
        maxEnd = end;
      }
    }
    if (currentCluster.length > 0) {
      clusters.push(currentCluster);
    }

    // Assign columns within each cluster
    for (const cluster of clusters) {
      const columns: Task[][] = [];
      
      for (const task of cluster) {
        let placed = false;
        for (let colIdx = 0; colIdx < columns.length; colIdx++) {
          // Check if task overlaps with any task in this column
          const hasOverlap = columns[colIdx].some(existing => {
            const existingStart = existing.startHour;
            const existingEnd = existing.startHour + existing.duration;
            const taskStart = task.startHour;
            const taskEnd = task.startHour + task.duration;
            return Math.max(existingStart, taskStart) < Math.min(existingEnd, taskEnd);
          });

          if (!hasOverlap) {
            columns[colIdx].push(task);
            placed = true;
            break;
          }
        }

        if (!placed) {
          columns.push([task]);
        }
      }

      // Record layout details for each task in the cluster
      const totalCols = columns.length;
      for (let colIdx = 0; colIdx < totalCols; colIdx++) {
        for (const task of columns[colIdx]) {
          layouts[task.id] = { colIdx, totalCols };
        }
      }
    }
  }

  return layouts;
}

interface TaskCardProps {
  task: Task;
  colIdx?: number;
  totalCols?: number;
  key?: any;
}

// Touch: how long a card or a resize handle is held still before dragging or resizing it.
export const LONG_PRESS_MS = 1000;
const LONG_PRESS_SLOP = 8;

function TaskCard({ task, colIdx = 0, totalCols = 1 }: TaskCardProps) {
  const {
    isDayConcluded,
    resizingTaskId,
    handleResizeStart,
    handleDragStart,
    handleDragEnd,
    justResizedTaskIdRef,
    triggerEditTask,
    clients,
    teams,
    draggingTask,
    tasks,
    setDragOverTeamId,
    setDragOverHour,
    dragOverTeamId,
    dragOverHour,
    handleDropRow,
    selectedDate,
    setSelectedDate,
    TODAY_DATE,
  } = useCalendar();

  // A substitution card is shown as its recurrent task's card, with its own hour, duration and team.
  const parentRecurrentTask = task.isSubstitutionTask
    ? ((tasks.find((t) => t.id === task.recurrentTaskId) as RecurrentTask | undefined) ?? null)
    : null;

  const cardRef = React.useRef<HTMLDivElement>(null);
  const tooltipRef = React.useRef<HTMLDivElement>(null);
  const tooltipScrollRef = React.useRef<HTMLDivElement>(null);
  const { isDragging: isDraggingTooltip, handlers: tooltipDragHandlers } = useDragScroll(tooltipScrollRef);

  // Tooltip calendar, like the one of the recurrence modal's confirmation step: it shows
  // the occurrences of the card's recurrence (of its parent, for a substitution).
  const previewTask: AnyTask = parentRecurrentTask ?? task;
  const previewExclusions = ((previewTask as RecurrentTask).exceptions?.exclusions ?? []).map((e) => e.date);
  const previewSubstitutions = ((previewTask as RecurrentTask).exceptions?.substitutions ?? []).map((s) => s.date);
  // Substitutions outside the occurrences are additional days (on one, it is a normal day).
  const previewAdditionalDays = (previewTask as RecurrentTask).isRecurrent
    ? additionalDays(previewTask as RecurrentTask)
    : [];
  const [previewYear, setPreviewYear] = React.useState(() => Number((selectedDate || task.date).slice(0, 4)));
  const [previewMonth, setPreviewMonth] = React.useState(() => Number((selectedDate || task.date).slice(5, 7)) - 1);
  const [isHovered, setIsHovered] = React.useState(false);
  const [coords, setCoords] = React.useState<{ top: number; left: number; positionClass: 'right' | 'left' } | null>(null);
  const hoverTimeoutRef = React.useRef<any>(null);

  // On touch, dragging and resizing start only after holding the card (or its resize
  // handle) still for LONG_PRESS_MS: a quick tap stays a click, which opens the edit form,
  // and a swipe before the hold ends scrolls the page.
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const isTouchDraggingRef = React.useRef(false);
  const movedSinceArmedRef = React.useRef(false);
  const pressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelHandlePressRef = React.useRef<(() => void) | null>(null);
  const [isPressArmed, setIsPressArmed] = React.useState(false);

  const clearPressTimer = () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    pressTimerRef.current = null;
  };

  // Keeps the click that follows a hold from opening the edit form.
  const suppressNextClick = () => {
    justResizedTaskIdRef.current = task.id;
    setTimeout(() => {
      if (justResizedTaskIdRef.current === task.id) justResizedTaskIdRef.current = null;
    }, 300);
  };

  const handleTouchStartCard = (e: React.TouchEvent) => {
    if (isReadOnly || isResizing) return;
    const target = e.target as HTMLElement;
    if (target.getAttribute('title')?.includes('Arraste para')) return;
    if (e.touches.length !== 1) return;

    touchStartPosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    isTouchDraggingRef.current = false;
    movedSinceArmedRef.current = false;
    clearPressTimer();
    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null;
      isTouchDraggingRef.current = true;
      setIsPressArmed(true);
      navigator.vibrate?.(30);
      suppressNextClick();
      handleDragStart({ preventDefault: () => {} } as any, task);
    }, LONG_PRESS_MS);
  };

  const handleTouchMoveCard = (e: React.TouchEvent) => {
    if (isReadOnly || isResizing || !touchStartPosRef.current || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dist = Math.hypot(touch.clientX - touchStartPosRef.current.x, touch.clientY - touchStartPosRef.current.y);

    if (!isTouchDraggingRef.current) {
      // Moved before the hold ended: a scroll, not a drag.
      if (dist > LONG_PRESS_SLOP) {
        clearPressTimer();
        touchStartPosRef.current = null;
      }
      return;
    }

    if (dist > LONG_PRESS_SLOP) movedSinceArmedRef.current = true;
    const targetElem = document.elementFromPoint(touch.clientX, touch.clientY);
    const cellElem = targetElem?.closest('[data-team-id]') as HTMLElement | null;
    if (cellElem) {
      const teamId = cellElem.getAttribute('data-team-id');
      const slotVal = cellElem.getAttribute('data-slot-hour');
      if (teamId && slotVal !== null) {
        const slotHour = parseFloat(slotVal);
        if (!isNaN(slotHour)) {
          setDragOverTeamId(teamId);
          setDragOverHour(slotHour);
        }
      }
    }
  };

  const handleTouchEndCard = (e: React.TouchEvent) => {
    clearPressTimer();
    if (isTouchDraggingRef.current) {
      // Held, then released without moving: nothing to drop.
      if (movedSinceArmedRef.current) {
        const changedTouch = e.changedTouches[0];
        let dropTeamId = dragOverTeamId;
        let dropHour = dragOverHour;

        if (changedTouch) {
          const targetElem = document.elementFromPoint(changedTouch.clientX, changedTouch.clientY);
          const cellElem = targetElem?.closest('[data-team-id]') as HTMLElement | null;
          if (cellElem) {
            const teamId = cellElem.getAttribute('data-team-id');
            const slotVal = cellElem.getAttribute('data-slot-hour');
            if (teamId && slotVal !== null) {
              dropTeamId = teamId;
              const slotHour = parseFloat(slotVal);
              if (!isNaN(slotHour)) {
                dropHour = slotHour;
              }
            }
          }
        }

        if (dropTeamId && dropHour !== null) {
          handleDropRow(e, dropTeamId);
        }
      }
      handleDragEnd();
      suppressNextClick();
    }

    touchStartPosRef.current = null;
    isTouchDraggingRef.current = false;
    movedSinceArmedRef.current = false;
    setIsPressArmed(false);
  };

  // React listens to touchmove passively: block the page scroll natively once a drag is armed.
  React.useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const blockScroll = (ev: TouchEvent) => {
      if (isTouchDraggingRef.current && ev.cancelable) ev.preventDefault();
    };
    el.addEventListener('touchmove', blockScroll, { passive: false });
    return () => el.removeEventListener('touchmove', blockScroll);
  }, []);

  React.useEffect(
    () => () => {
      clearPressTimer();
      cancelHandlePressRef.current?.();
    },
    []
  );

  // A resize handle: the mouse resizes at once; a touch only after holding it still.
  const handleResizePointerDown = (e: React.PointerEvent, direction: 'top' | 'bottom') => {
    const el = e.currentTarget as HTMLElement;
    if (e.pointerType !== 'touch') {
      el.setPointerCapture?.(e.pointerId);
      handleResizeStart(e, task, direction);
      return;
    }

    e.stopPropagation();
    cancelHandlePressRef.current?.();
    const { pointerId, clientX, clientY } = e;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId && Math.hypot(ev.clientX - clientX, ev.clientY - clientY) > LONG_PRESS_SLOP) cancel();
    };
    const timer = setTimeout(() => {
      cancel();
      navigator.vibrate?.(30);
      try {
        el.setPointerCapture?.(pointerId);
      } catch {
        // The pointer may already be gone.
      }
      handleResizeStart(
        { clientY, stopPropagation: () => {}, preventDefault: () => {} } as unknown as React.PointerEvent,
        task,
        direction
      );
    }, LONG_PRESS_MS);
    const cancel = () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
      cancelHandlePressRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    cancelHandlePressRef.current = cancel;
  };

  const isResizing = resizingTaskId === task.id;
  const showTooltip = isHovered && !draggingTask && !isResizing && coords !== null;

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 200); // 200ms delay to move cursor into the tooltip
  };

  const updateCoords = () => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    // w-72 (288px), or sm:w-[36rem] (576px) with the calendar in a second column
    const tooltipWidth = tooltipRef.current?.offsetWidth || (window.innerWidth >= 640 && showTooltipCalendar ? 576 : 288);
    const tooltipHeight = tooltipRef.current ? tooltipRef.current.offsetHeight : 340;

    let positionClass: 'right' | 'left' = 'right';
    let left = rect.right + 10;

    // Check if it fits on the right
    if (left + tooltipWidth > window.innerWidth - 10) {
      // Try left side
      left = rect.left - 10 - tooltipWidth;
      positionClass = 'left';
      if (left < 10) {
        // Use whichever side has more space
        const spaceRight = window.innerWidth - rect.right;
        const spaceLeft = rect.left;
        if (spaceRight >= spaceLeft) {
          left = rect.right + 10;
          positionClass = 'right';
        } else {
          left = rect.left - 10 - tooltipWidth;
          positionClass = 'left';
        }
      }
    }

    // Clamp left within window bounds if absolutely necessary
    if (left < 10) left = 10;
    if (left + tooltipWidth > window.innerWidth - 10) {
      left = window.innerWidth - tooltipWidth - 10;
    }

    // Centered vertically relative to the card
    let top = rect.top + window.scrollY + rect.height / 2 - tooltipHeight / 2;

    // Clamp top within viewport boundaries
    const minTop = window.scrollY + 10;
    const maxTop = window.scrollY + window.innerHeight - tooltipHeight - 10;
    if (top < minTop) top = minTop;
    if (top > maxTop) top = maxTop;

    setCoords({ left, top, positionClass });
  };

  React.useEffect(() => {
    if (isHovered) {
      // Run once immediately
      updateCoords();
      // Run again after a tiny delay so the DOM element is rendered and has its real height
      const t = setTimeout(() => {
        updateCoords();
      }, 0);
      
      const handleScrollAndResize = () => {
        updateCoords();
      };

      // true/capture: true is essential to capture scroll events of the scrollable inner timeline grid as well!
      window.addEventListener('scroll', handleScrollAndResize, { capture: true, passive: true });
      window.addEventListener('resize', handleScrollAndResize);

      return () => {
        clearTimeout(t);
        window.removeEventListener('scroll', handleScrollAndResize, { capture: true });
        window.removeEventListener('resize', handleScrollAndResize);
      };
    } else {
      setCoords(null);
    }
  }, [isHovered]);

  React.useEffect(() => {
    const el = tooltipRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.stopPropagation();

      const scrollable = el.querySelector('.tooltip-scroll-container') as HTMLDivElement | null;
      if (!scrollable) {
        e.preventDefault();
        return;
      }

      const delta = e.deltaY;
      if (delta === 0) {
        e.preventDefault();
        return;
      }

      const scrollTop = scrollable.scrollTop;
      const scrollHeight = scrollable.scrollHeight;
      const clientHeight = scrollable.clientHeight;

      const canScrollUp = scrollTop > 0;
      const canScrollDown = scrollTop + clientHeight < scrollHeight;

      if (delta < 0 && canScrollUp) {
        scrollable.scrollTop = Math.max(0, scrollTop + delta);
      } else if (delta > 0 && canScrollDown) {
        scrollable.scrollTop = Math.min(scrollHeight - clientHeight, scrollTop + delta);
      }

      e.preventDefault();
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [showTooltip, coords]);

  React.useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  if (task.teamId === null) return null;

  const teamIdx = teams.findIndex((t) => t.id === task.teamId);
  if (teamIdx === -1) return null;

  const rowStart = Math.round((task.startHour - 6.0) * 2) + 3;
  const rowSpan = Math.round(task.duration * 2);

  const styles = COLOR_CLASSES[getTaskColor(task, parentRecurrentTask)];
  const is30Min = task.duration === 0.5;
  // A history task carries its own copy of the client.
  const clientObj = clientOfTask(task, clients);
  const clientName = clientObj ? clientObj.name : 'Limpeza de Residência';
  const canEdit = useCanEdit();
  const isReadOnly = isDayConcluded || !canEdit;
  // A closed day shows its history: the recurrence calendar does not apply to it
  const showTooltipCalendar = !isDayConcluded;

  // Only the client name opens the edit form, not the rest of the card. Visitors see the
  // details on hover/tap. Not after a resize (its pointer up also clicks).
  const openEdit = () => {
    if (!canEdit || justResizedTaskIdRef.current === task.id) return;
    triggerEditTask(task);
  };
  const editNameProps = canEdit
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: openEdit,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openEdit();
          }
        },
        title: `${clientName} — clique para editar`,
        className: 'cursor-pointer hover:underline underline-offset-2 focus:outline-none focus-visible:underline',
      }
    : { title: clientName, className: '' };

  const cardRect = cardRef.current?.getBoundingClientRect();
  const tooltipHeight = tooltipRef.current?.offsetHeight || 340;
  const rawArrowTop = cardRect && coords
    ? (cardRect.top + cardRect.height / 2) - (coords.top - window.scrollY)
    : tooltipHeight / 2;
  const arrowTop = Math.max(16, Math.min(tooltipHeight - 16, rawArrowTop));

  const arrowStyle: React.CSSProperties = coords?.positionClass === 'right'
    ? {
        position: 'absolute',
        top: `${arrowTop}px`,
        left: '0',
        transform: 'translate(-100%, -50%)',
        borderWidth: '6px',
        borderStyle: 'solid',
        borderColor: 'transparent white transparent transparent',
      }
    : {
        position: 'absolute',
        top: `${arrowTop}px`,
        right: '0',
        transform: 'translate(100%, -50%)',
        borderWidth: '6px',
        borderStyle: 'solid',
        borderColor: 'transparent transparent transparent white',
      };

  const tooltipElement = showTooltip && coords && createPortal(
    <div
      ref={tooltipRef}
      onClick={(e) => e.stopPropagation()}
      // The tooltip is portaled, but React still bubbles its events to the card:
      // keep touches here from starting a drag of the card.
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onTouchCancel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'absolute',
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className={`z-[9999] bg-white text-slate-800 p-4 rounded-2xl shadow-2xl border-2 border-slate-900/10 w-72 ${showTooltipCalendar ? 'sm:w-[36rem]' : ''} pointer-events-auto animate-in fade-in zoom-in-95 duration-150`}
    >
      <div
        ref={tooltipScrollRef}
        {...tooltipDragHandlers}
        className={`tooltip-scroll-container max-h-96 overflow-y-auto overscroll-y-contain pr-1.5 scrollbar-thin scrollbar-thumb-slate-200 touch-none select-none ${
          isDraggingTooltip ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Two columns: details on the left, calendar on the right (stacked on small screens) */}
        <div className={`grid grid-cols-1 gap-4 ${showTooltipCalendar ? 'sm:grid-cols-[minmax(0,1fr)_17rem]' : ''}`}>
          <div className="min-w-0">
            <TaskSummary clients={clients} teams={teams} task={task} tasks={tasks} showClientContact />
          </div>

          {showTooltipCalendar && (
          <div className="pt-3 border-t border-slate-100 sm:pt-0 sm:border-t-0 sm:pl-4 sm:border-l">
            <CalendarGrid
              id={`tooltip-calendar-${task.id}`}
              year={previewYear}
              month={previewMonth}
              onMonthChange={(y, m) => {
                setPreviewYear(y);
                setPreviewMonth(m);
              }}
              mode="preview"
              task={previewTask}
              exclusions={previewExclusions}
              substitutions={previewSubstitutions}
              todayStr={TODAY_DATE}
              onDayClick={(day) => {
                // Opens that day on the app's calendar
                setIsHovered(false);
                setSelectedDate(day);
              }}
            />
            {(previewTask as RecurrentTask).isRecurrent && (
              <div className="mt-2 flex flex-wrap gap-2 justify-center text-[10px] font-bold font-sans">
                <div className="flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-900" />
                  <span className="text-slate-500">Agendado</span>
                </div>
                {previewExclusions.length > 0 && (
                  <div className="flex items-center gap-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-rose-600" />
                    <span className="text-slate-500">Cancelado</span>
                  </div>
                )}
                {previewAdditionalDays.length > 0 && (
                  <div className="flex items-center gap-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-sky-500 border border-sky-600" />
                    <span className="text-slate-500">Adicional</span>
                  </div>
                )}
              </div>
            )}
          </div>
          )}
        </div>
      </div>
      {/* Tooltip Arrow */}
      <div style={arrowStyle} />
    </div>,
    document.body
  );

  const isThisCardDragging = draggingTask?.id === task.id;
  const isOtherCardDragging = draggingTask && draggingTask.id !== task.id;

  if (is30Min) {
    return (
      <div
        id={`task-card-${task.id}`}
        ref={cardRef}
        draggable={!isResizing && !isReadOnly}
        onDragStart={isReadOnly ? undefined : (e) => handleDragStart(e, task)}
        onDragEnd={isReadOnly ? undefined : handleDragEnd}
        onTouchStart={isReadOnly ? undefined : handleTouchStartCard}
        onTouchMove={isReadOnly ? undefined : handleTouchMoveCard}
        onTouchEnd={isReadOnly ? undefined : handleTouchEndCard}
        onTouchCancel={isReadOnly ? undefined : handleTouchEndCard}
        onContextMenu={isReadOnly ? undefined : (e) => touchStartPosRef.current && e.preventDefault()}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`relative rounded-xl border flex flex-row items-center justify-between py-0.5 px-2 select-none [-webkit-touch-callout:none] my-0 mx-1 border-opacity-70 overflow-hidden ${styles.bg} ${styles.bgHover} group ${
          isResizing 
            ? 'cursor-ns-resize ring-2 ring-slate-800 shadow-md scale-[1.01] z-30 transition-none' 
            : isReadOnly
              ? 'cursor-default hover:shadow-md hover:scale-[1.01] transition-all duration-150 z-10'
              : 'cursor-grab active:cursor-grabbing hover:shadow-md hover:scale-[1.01] transition-all duration-150 z-10'
        } ${isPressArmed ? 'ring-2 ring-slate-800 shadow-lg' : ''} ${isThisCardDragging ? 'opacity-40 ring-2 ring-slate-400 pointer-events-none' : isOtherCardDragging ? 'pointer-events-none opacity-40' : ''}`}
        style={{
          gridRowStart: rowStart,
          gridRowEnd: rowStart + rowSpan,
          gridColumnStart: teamIdx + 2,
          gridColumnEnd: teamIdx + 3,
          justifySelf: 'start',
          width: `calc(100% / ${totalCols} - 4px)`,
          marginLeft: `calc((100% / ${totalCols}) * ${colIdx} + 2px)`,
        }}
      >
        {/* Accent Side Ribbon */}
        <span className={`absolute top-0 left-0 bottom-0 w-1 rounded-l-xl ${styles.accent}`} />
        
        {/* Top Resize Handle visual bar */}
        {!isReadOnly && (
          <div
            onPointerDown={(e) => handleResizePointerDown(e, 'top')}
            className="absolute top-0 left-0 right-0 h-3 md:h-1.5 cursor-ns-resize z-25 touch-none"
            title="Arraste para alterar o horário de início"
          />
        )}
        
        {/* Bottom Resize Handle visual bar */}
        {!isReadOnly && (
          <div
            onPointerDown={(e) => handleResizePointerDown(e, 'bottom')}
            className="absolute bottom-0 left-0 right-0 h-3 md:h-1.5 cursor-ns-resize z-25 touch-none"
            title="Arraste para alterar a duração"
          />
        )}

        <div className="pl-1.5 flex items-center justify-between w-full min-w-0 gap-1.5 overflow-hidden">
          <h4 className="text-[10px] font-bold leading-normal tracking-tight text-slate-800 truncate">
            <span {...editNameProps}>{clientName}</span>
          </h4>
        </div>

        {tooltipElement}
      </div>
    );
  }

  return (
    <div
      id={`task-card-${task.id}`}
      ref={cardRef}
      draggable={!isResizing && !isReadOnly}
      onDragStart={isReadOnly ? undefined : (e) => handleDragStart(e, task)}
      onDragEnd={isReadOnly ? undefined : handleDragEnd}
      onTouchStart={isReadOnly ? undefined : handleTouchStartCard}
      onTouchMove={isReadOnly ? undefined : handleTouchMoveCard}
      onTouchEnd={isReadOnly ? undefined : handleTouchEndCard}
      onTouchCancel={isReadOnly ? undefined : handleTouchEndCard}
      onContextMenu={isReadOnly ? undefined : (e) => touchStartPosRef.current && e.preventDefault()}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative rounded-xl border flex flex-col justify-between px-2 py-1.5 select-none [-webkit-touch-callout:none] my-0 mx-1 border-opacity-70 overflow-hidden ${styles.bg} ${styles.bgHover} group ${
        isResizing 
          ? 'cursor-ns-resize ring-2 ring-slate-800 shadow-md scale-[1.01] z-30 transition-none' 
          : isReadOnly
            ? 'cursor-default hover:shadow-md hover:scale-[1.01] transition-all duration-150 z-10'
            : 'cursor-grab active:cursor-grabbing hover:shadow-md hover:scale-[1.01] transition-all duration-150 z-10'
      } ${isPressArmed ? 'ring-2 ring-slate-800 shadow-lg' : ''} ${isThisCardDragging ? 'opacity-40 ring-2 ring-slate-400 pointer-events-none' : isOtherCardDragging ? 'pointer-events-none opacity-40' : ''}`}
      style={{
        gridRowStart: rowStart,
        gridRowEnd: rowStart + rowSpan,
        gridColumnStart: teamIdx + 2,
        gridColumnEnd: teamIdx + 3,
        justifySelf: 'start',
        width: `calc(100% / ${totalCols} - 4px)`,
        marginLeft: `calc((100% / ${totalCols}) * ${colIdx} + 2px)`,
      }}
    >
      {/* Accent Side Ribbon */}
      <span className={`absolute top-0 left-0 bottom-0 w-1 rounded-l-xl ${styles.accent}`} />
      
      {/* Top Resize Handle visual bar */}
      {!isReadOnly && (
        <div
          onPointerDown={(e) => handleResizePointerDown(e, 'top')}
          className="absolute top-0 left-0 right-0 h-3 md:h-2 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity z-25 touch-none"
          title="Arraste para alterar o horário de início"
        >
          <div className="w-8 h-1 md:h-0.5 rounded bg-slate-400/[0.45] hover:bg-slate-600 transition-colors" />
        </div>
      )}
      
      {/* Bottom Resize Handle visual bar */}
      {!isReadOnly && (
        <div
          onPointerDown={(e) => handleResizePointerDown(e, 'bottom')}
          className="absolute bottom-0 left-0 right-0 h-3 md:h-2 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity z-25 touch-none"
          title="Arraste para alterar a duração"
        >
          <div className="w-8 h-1 md:h-0.5 rounded bg-slate-400/[0.45] hover:bg-slate-600 transition-colors" />
        </div>
      )}
      
      <div className="pl-1.5 flex flex-col h-full justify-start min-w-0 overflow-hidden">
        <div>
          {/* Card header */}
          <div className="flex items-start justify-between gap-1.5 min-w-0">
            <div className="flex items-start gap-1 w-full min-w-0 overflow-hidden">
              <h4 
                className={`text-[10px] font-bold leading-snug tracking-tight text-slate-800 break-words [word-break:break-word] overflow-hidden ${
                  task.duration <= 1 ? 'line-clamp-2' : task.duration <= 2 ? 'line-clamp-3' : 'line-clamp-4'
                }`}
              >
                <span {...editNameProps}>{clientName}</span>
              </h4>
            </div>
          </div>
        </div>
      </div>

      {tooltipElement}
    </div>
  );
}

function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CalendarPage() {
  const existingTeamContext = useOptionalTeam();
  const content = (
    <TaskModalProvider>
      <TaskProvider>
        <CalendarProvider>
          <CalendarPageContent />
        </CalendarProvider>
      </TaskProvider>
    </TaskModalProvider>
  );

  return existingTeamContext ? content : <TeamProvider>{content}</TeamProvider>;
}

function CalendarPageContent() {
  const {
    selectedDate,
    setSelectedDate,
    isDayConcluded,
    timelineGridRef,
    dragOverTeamId,
    dragOverHour,
    setDragOverTeamId,
    setDragOverHour,
    draggingTask,
    handleDropRow,
    filteredTasksForDay,
    clients,
    triggerNewTaskOnRow,
  } = useCalendar();

  const {
    tasks,
    exceptRecurrentTasks,
    handleChoiceSelect,
    handleSaveTask,
    handleDeleteTask,
  } = useTask();

  const {
    isCreateChoiceModalOpen,
    setIsCreateChoiceModalOpen,
    handleCreateChoiceSelect,
    isChoiceModalOpen,
    handleChoiceCancel,
    choiceModalTask,
    choiceModalAction,
    pendingChange,
    isModalOpen,
    setIsModalOpen,
    modalEditTask,
    setModalEditTask,
    isSingleModalOpen,
    setIsSingleModalOpen,
    modalDefaultTeamId,
    setModalDefaultTeamId,
    modalDefaultHour,
    setModalDefaultHour,
    modalDefaultDuration,
    setModalDefaultDuration,
  } = useTaskModal();

  const {
    teams,
    activeTeamForMembers,
    setActiveTeamForMembers,
    teamMembersByDate,
    getTeamMembersForDate,
    handleSaveTeamMembersForDate,
  } = useTeam();

  const {
    teamDayEmployeesHistory,
    historicalTasks,
    addToast,
    employees,
  } = useApp();

  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = React.useState(false);
  const [isPdfGenerating, setIsPdfGenerating] = React.useState(false);
  const headerMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleDownloadPdfOption = async () => {
    setIsHeaderMenuOpen(false);
    setIsPdfGenerating(true);
    try {
      await generateCalendarPdf('printable-calendar', selectedDate);
      addToast('success', 'Sucesso', 'PDF do cronograma gerado e baixado com sucesso!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      addToast('error', 'Erro', 'Falha ao gerar o PDF do cronograma.');
    } finally {
      setIsPdfGenerating(false);
    }
  };

  const isDownRef = React.useRef(false);
  const startXRef = React.useRef(0);
  const scrollLeftRef = React.useRef(0);
  const touchStartYRef = React.useRef(0);
  const isHorizontalSwipeRef = React.useRef(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('button') || 
      target.closest('[draggable="true"]') || 
      target.closest('input') || 
      target.closest('[id^="task-card-"]') ||
      target.closest('.cursor-pointer')
    ) {
      return;
    }
    isDownRef.current = true;
    startXRef.current = e.pageX - (timelineGridRef.current?.offsetLeft || 0);
    scrollLeftRef.current = timelineGridRef.current?.scrollLeft || 0;
  };

  const handleMouseLeaveOrUp = () => {
    isDownRef.current = false;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDownRef.current || !timelineGridRef.current) return;
    e.preventDefault();
    const x = e.pageX - timelineGridRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.5;
    timelineGridRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('button') || 
      target.closest('[draggable="true"]') || 
      target.closest('input') || 
      target.closest('[id^="task-card-"]') ||
      target.closest('.cursor-pointer')
    ) {
      return;
    }
    isDownRef.current = true;
    startXRef.current = e.touches[0].pageX - (timelineGridRef.current?.offsetLeft || 0);
    touchStartYRef.current = e.touches[0].pageY;
    scrollLeftRef.current = timelineGridRef.current?.scrollLeft || 0;
    isHorizontalSwipeRef.current = false;
  };

  const handleTouchEnd = () => {
    isDownRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDownRef.current || !timelineGridRef.current) return;
    
    const x = e.touches[0].pageX - timelineGridRef.current.offsetLeft;
    const y = e.touches[0].pageY;
    const walkX = x - startXRef.current;
    const walkY = y - touchStartYRef.current;

    if (!isHorizontalSwipeRef.current && Math.abs(walkX) > Math.abs(walkY) && Math.abs(walkX) > 10) {
      isHorizontalSwipeRef.current = true;
    }

    if (isHorizontalSwipeRef.current) {
      if (e.cancelable) {
        e.preventDefault();
      }
      const walk = walkX * 1.5;
      timelineGridRef.current.scrollLeft = scrollLeftRef.current - walk;
    }
  };



  const canEdit = useCanEdit();
  const isReadOnly = isDayConcluded || !canEdit;
  // Press an empty slot and drag to choose the hours of a new task or recurrence.
  const { range: createRange, onPointerDown: startCreateDrag } = useCreateDrag({
    holdMs: LONG_PRESS_MS,
    onSelect: triggerNewTaskOnRow,
  });
  const isRosterLocked = isDayConcluded || !canEdit;

  // Store monitor and copy/download state
  const storeTasks = useTaskStore((state) => state.tasks);
  const storeRecurrentTasks = useTaskStore((state) => state.recurrentTasks);

  const storeClients = useClientStore((state) => state.clients);
  const storeEmployees = useEmployeeStore((state) => state.employees);
  const storeClosedMonths = useClosedMonthStore((state) => state.closedMonths);

  const [copiedTasks, setCopiedTasks] = React.useState(false);
  const [copiedRecurrent, setCopiedRecurrent] = React.useState(false);
  const [copiedHistorical, setCopiedHistorical] = React.useState(false);
  const [copiedTeamDayEmployees, setCopiedTeamDayEmployees] = React.useState(false);
  const [copiedTeamDayEmployeesHistory, setCopiedTeamDayEmployeesHistory] = React.useState(false);
  const [copiedClients, setCopiedClients] = React.useState(false);
  const [copiedEmployees, setCopiedEmployees] = React.useState(false);
  const [copiedClosedMonths, setCopiedClosedMonths] = React.useState(false);
  const [activeDevTab, setActiveDevTab] = React.useState<'tasks' | 'recurrent' | 'historical' | 'team_day_employees' | 'team_day_employees_history' | 'closed_months' | 'clients' | 'employees'>('tasks');

  const devTabsRef = React.useRef<HTMLDivElement>(null);
  const [isDraggingDevTabs, setIsDraggingDevTabs] = React.useState(false);

  React.useEffect(() => {
    const el = devTabsRef.current;
    if (!el) return;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let totalMoved = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      isDown = true;
      setIsDraggingDevTabs(true);
      startX = e.clientX;
      scrollLeft = el.scrollLeft;
      totalMoved = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown) return;
      const x = e.clientX;
      const walk = (x - startX);
      totalMoved = Math.abs(x - startX);

      if (totalMoved > 3) {
        el.scrollLeft = scrollLeft - walk;
      }
    };

    const onPointerUp = () => {
      if (!isDown) return;
      isDown = false;
      setIsDraggingDevTabs(false);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0 && e.deltaX === 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (totalMoved > 5) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('click', onClickCapture, true);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, []);

  const computedTeamDayEmployees: TeamDayEmployees[] = React.useMemo(() => {
    const stateKeys = Object.keys(teamMembersByDate || {});
    const configuredDates = Array.from(new Set([dateConfig.getDefaultDate(), ...stateKeys]));
    configuredDates.sort();

    return configuredDates.map(dateStr => {
      const teamsList = teams.map(t => {
        const empIds = getTeamMembersForDate(dateStr, t.id);
        const emps = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
        return {
          slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-'),
          employees: emps
        };
      });

      return {
        date: new Date(dateStr + 'T12:00:00'),
        teams: teamsList
      };
    });
  }, [teams, employees, getTeamMembersForDate, teamMembersByDate]);

  const handleCopyTasks = (data: any, setCopied: React.Dispatch<React.SetStateAction<boolean>>) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => console.error('Erro ao copiar', err));
  };

  const choiceModalClientName = React.useMemo(() => {
    if (!choiceModalTask || !choiceModalTask.clientId) return '';
    const client = clients.find((c) => c.id === choiceModalTask.clientId);
    return client ? client.name : '';
  }, [choiceModalTask, clients]);

  const choiceModalTeamName = React.useMemo(() => {
    if (!choiceModalTask || !choiceModalTask.teamId) return '';
    const team = teams.find((t) => t.id === choiceModalTask.teamId);
    return team ? team.name : '';
  }, [choiceModalTask, teams]);

  const resolvedRecurrentTask = React.useMemo(() => {
    if (!choiceModalTask) return null;
    const rTask = choiceModalTask as any;
    if (rTask.isRecurrent) return rTask;
    if (choiceModalTask.recurrentTaskId) {
      const parent = tasks.find(t => t.id === choiceModalTask.recurrentTaskId) as any;
      if (parent && parent.isRecurrent) return parent;
    }
    return null;
  }, [choiceModalTask, tasks]);

  const choiceModalStartHour = choiceModalTask?.startHour;
  const choiceModalDuration = choiceModalTask?.duration;
  const choiceModalIsRecurrent = !!resolvedRecurrentTask;
  const choiceModalRecurrenceType = resolvedRecurrentTask?.recurrenceType;
  const choiceModalRecurrenceWeekdays = resolvedRecurrentTask?.recurrenceWeekdays;

  return (
    <>
      {/* Days navigation toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200/60 mb-5">
        <div className="flex items-center gap-3">
          {/* Date Display title */}
          <div>
            <h2 className="text-md font-bold text-slate-900 tracking-tight font-sans">
              {formatFriendlyDate(selectedDate)}
            </h2>
          </div>
        </div>

        {/* Quick Date Inputs */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium font-sans">Ir para data:</span>
          
          <button
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-950 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            title="Dia anterior"
          >
            <ChevronLeft size={16} />
          </button>

          <DatePicker
            value={selectedDate}
            onChange={setSelectedDate}
          />

          <button
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-950 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            title="Próximo dia"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Legenda de Cores das Tarefas */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-5 text-xs font-sans font-medium text-slate-500 bg-slate-50/70 border border-slate-200/60 rounded-xl px-4 py-2.5">
        <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Cores por Tipo de Tarefa:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shadow-xs border border-sky-600/20" />
          <span>Tarefa Única</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs border border-emerald-600/20" />
          <span>Semanal</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-xs border border-rose-600/20" />
          <span>Quinzenal</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-xs border border-amber-600/20" />
          <span>Mensal</span>
        </div>
      </div>

      {/* Print Stylesheet injection */}
      <style>{`
        @media print {
          /* Hide global headers, footers, page-level toolbars, alerts, side sections, etc. */
          body > #root > div > :not(main),
          body > #root > div > main > :not(#printable-calendar-wrapper) {
            display: none !important;
          }
          
          /* Full page utilization for the printable calendar */
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          
          #printable-calendar-wrapper {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          
          #printable-calendar {
            border: 1px solid #cbd5e1 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            width: 100% !important;
          }
          
          #printable-calendar-header-buttons {
            display: none !important;
          }
          
          /* Force expansion of the horizontal layout so teams and tasks are fully visible */
          .overflow-x-auto {
            overflow: visible !important;
            overflow-x: visible !important;
          }
          
          /* Force browsers to print colors and background fills */
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Master bento layout: scheduler timeline */}
      <div className="w-full" id="printable-calendar-wrapper">
        
        {/* Main timeline scheduler track */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden flex flex-col" id="printable-calendar">
          
          {/* Header of the calendar table */}
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm tracking-tight font-sans flex flex-wrap items-center gap-2">
                <span>Agenda de Alocações</span>
                {isDayConcluded && (
                  <span className="inline-flex items-center gap-2 font-bold text-emerald-700">
                    <span className="text-slate-300 font-normal">|</span>
                    <span>Histórico Consolidado</span>
                  </span>
                )}
                <span className="hidden print:inline text-xs text-slate-500 font-semibold font-sans">
                  — {formatFriendlyDate(selectedDate)}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 font-medium font-sans hidden print:block">
                Cronograma diário de equipes e cards de tarefas
              </p>
            </div>

            {/* Date replicated in middle header */}
            <div className="font-bold text-slate-800 text-xs sm:text-sm tracking-tight font-sans text-center">
              {formatFriendlyDate(selectedDate)}
            </div>
            
            <div className="relative inline-block text-left" ref={headerMenuRef} id="printable-calendar-header-buttons">
              <button
                onClick={() => setIsHeaderMenuOpen(prev => !prev)}
                disabled={isPdfGenerating}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer shadow-xs border border-slate-700/50"
                id="btn-calendar-header-dropdown"
              >
                {isPdfGenerating ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>Gerando PDF...</span>
                  </>
                ) : (
                  <>
                    <span>Opções</span>
                    <ChevronDown size={14} className={`text-slate-300 transition-transform duration-200 ${isHeaderMenuOpen ? 'rotate-180' : ''}`} />
                  </>
                )}
              </button>

              {isHeaderMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl shadow-lg border border-slate-200/80 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  {!isReadOnly && (
                    <>
                      <button
                        onClick={() => {
                          setIsHeaderMenuOpen(false);
                          setModalEditTask(null);
                          setModalDefaultTeamId(null);
                          setModalDefaultHour(8.0);
                          setModalDefaultDuration(1.0);
                          setIsSingleModalOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5 transition cursor-pointer"
                        id="btn-dropdown-create-single-task"
                      >
                        <Plus size={15} className="text-emerald-600 shrink-0" />
                        <span>Criar Tarefa</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsHeaderMenuOpen(false);
                          setModalEditTask(null);
                          setModalDefaultTeamId(null);
                          setModalDefaultHour(8.0);
                          setModalDefaultDuration(1.0);
                          setIsModalOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-2.5 transition cursor-pointer"
                        id="btn-dropdown-create-recurrent-task"
                      >
                        <Repeat size={14} className="text-slate-600 shrink-0" />
                        <span>Criar (Regra / Recorrência)</span>
                      </button>

                      <div className="my-1 border-t border-slate-100" />
                    </>
                  )}

                  <button
                    onClick={handleDownloadPdfOption}
                    disabled={isPdfGenerating}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-2.5 transition cursor-pointer"
                    id="btn-dropdown-download-pdf"
                  >
                    <Printer size={15} className="text-slate-600 shrink-0" />
                    <span>Baixar PDF</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Scrollable grid container */}
          <div 
            className="w-full overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing select-none" 
            ref={timelineGridRef}
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeaveOrUp}
            onMouseUp={handleMouseLeaveOrUp}
            onMouseMove={handleMouseMove}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchMove={handleTouchMove}
          >
            
            {/* Force minimum width to guarantee columns render nicely */}
            {(() => {
              const displayTeams = teams ?? [];
              return (
                <div className="min-w-[850px] relative">
                  
                  <div 
                    className="grid select-none relative" 
                    style={{
                      gridTemplateColumns: `80px repeat(${displayTeams.length}, minmax(150px, 1fr))`,
                      gridTemplateRows: `50px 48px repeat(${getTimeSlots(6, 19, 0.5).length}, minmax(24px, auto))`
                    }}
                  >
                    {/* 1. Sticky Column Headers: Horário & Teams */}
                    <div 
                      className="sticky top-0 bg-slate-50 border-b border-r border-slate-200 flex items-center justify-center font-bold text-[10px] text-slate-400 uppercase tracking-widest font-sans z-35"
                      style={{ gridRow: '1 / span 2', gridColumn: '1' }}
                    >
                      Horário
                    </div>

                    {displayTeams.map((team, idx) => (
                      <div
                        key={team.id}
                        className="sticky top-0 bg-slate-50 border-b border-r border-slate-200 p-3 z-30 select-none flex flex-col items-center justify-center text-center h-[50px]"
                        style={{
                          gridRow: '1',
                          gridColumn: `${idx + 2}`,
                        }}
                      >
                        <div className="flex items-center gap-1.5 justify-center">
                          <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                            {team.name}
                          </span>
                        </div>
                      </div>
                    ))}

                    {/* 1.5. Team Employee Assignment Row */}
                    {displayTeams.map((team, idx) => {
                      const assignedIds = getTeamMembersForDate(selectedDate, team.id);
                      const assignedEmployees = assignedIds.map(id => employees.find(e => e.id === id)).filter(Boolean);
                      return (
                        <div
                          key={`team-employees-${team.id}`}
                          onClick={isRosterLocked ? undefined : () => setActiveTeamForMembers(team)}
                          className={`sticky top-[50px] bg-slate-50 border-b-2 border-r border-slate-200 px-2 py-1 z-30 select-none flex items-center justify-center transition duration-150 text-center min-h-[48px] overflow-hidden ${
                            isRosterLocked ? 'cursor-default opacity-85' : 'cursor-pointer hover:bg-slate-100/80'
                          }`}
                          style={{
                            gridRow: '2',
                            gridColumn: `${idx + 2}`,
                          }}
                          title={isDayConcluded ? "Mês fechado: escala no histórico, bloqueada para edição" : canEdit ? "Clique para gerenciar integrantes" : undefined}
                        >
                          {assignedEmployees.length === 0 ? (
                            isRosterLocked ? (
                              <span className="text-[10px] text-slate-400 font-bold font-sans">
                                Sem Integrantes
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-bold hover:text-slate-600 transition flex items-center gap-0.5">
                                + Atribuir Empregados
                              </span>
                            )
                          ) : (
                            <div className="flex flex-wrap gap-1 justify-center max-w-full">
                              {assignedEmployees.map((emp) => (
                                <span
                                  key={emp.id}
                                  className="inline-flex items-center text-[9px] font-bold bg-white text-slate-700 px-1.5 py-0.5 rounded-lg border border-slate-200/80 shadow-xs shrink-0 max-w-[90px] truncate"
                                  title={emp.name}
                                >
                                  {emp.name.split(' ')[0]}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* 2. Generation of background grid cells & left hour labels */}
                    {getTimeSlots(6, 19, 0.5).map((slot, slotIdx) => (
                      <React.Fragment key={slot}>
                        
                        {/* Left timeline hour labels */}
                        <div
                          className="sticky left-0 bg-white border-r border-b border-slate-200/85 py-1 px-2 text-right pr-3.5 z-25 flex items-center justify-end h-6 text-[10px] font-mono font-bold text-slate-500"
                          style={{
                            gridRow: `${slotIdx + 3}`,
                            gridColumn: '1'
                          }}
                        >
                          <span>{formatHour(slot)}</span>
                        </div>

                        {/* Background grid cells for each team */}
                        {displayTeams.map((team, teamIdx) => {
                          const isCurrentlyHovered = dragOverTeamId === team.id && dragOverHour === slot;
                          return (
                            <div
                              key={`${team.id}-${slot}`}
                              data-team-id={team.id}
                              data-slot-hour={slot}
                              onDragEnter={isReadOnly ? undefined : (e) => {
                                e.preventDefault();
                                if (e.dataTransfer) {
                                  e.dataTransfer.dropEffect = 'move';
                                }
                                setDragOverTeamId(team.id);
                                setDragOverHour(slot);
                              }}
                              onDragOver={isReadOnly ? undefined : (e) => {
                                e.preventDefault();
                                if (e.dataTransfer) {
                                  e.dataTransfer.dropEffect = 'move';
                                }
                                setDragOverTeamId(team.id);
                                setDragOverHour(slot);
                              }}
                              onDrop={isReadOnly ? undefined : (e) => {
                                e.preventDefault();
                                handleDropRow(e, team.id);
                              }}
                              onPointerDown={isReadOnly ? undefined : (e) => startCreateDrag(e, team.id, slot)}
                              onClick={isReadOnly ? undefined : () => {
                                triggerNewTaskOnRow(team.id, slot);
                              }}
                              className={`border-b border-r border-slate-100 min-h-6 transition relative group/cell ${
                                isReadOnly
                                  ? 'cursor-not-allowed bg-slate-50/20'
                                  : 'cursor-pointer hover:bg-slate-100/40'
                              } ${
                                isCurrentlyHovered && !isReadOnly
                                  ? 'bg-slate-100/70 border-y border-dashed border-slate-300' 
                                  : ''
                              }`}
                              style={{
                                gridRow: `${slotIdx + 3}`,
                                gridColumn: `${teamIdx + 2}`
                              }}
                            />
                          );
                        })}
                      </React.Fragment>
                    ))}

                    {/* 3. Drag Ghost preview helper */}
                    {draggingTask && dragOverTeamId && dragOverHour !== null && (
                      (() => {
                        const teamIdx = displayTeams.findIndex((t) => t.id === dragOverTeamId);
                        if (teamIdx === -1) return null;

                        const rowStart = Math.round((dragOverHour - 6.0) * 2) + 3;
                        const rowSpan = Math.round(draggingTask.duration * 2);

                        return (
                          <div
                            className="border-2 border-dashed border-slate-400 bg-slate-100/50 rounded-xl pointer-events-none z-20 my-0 mx-1 flex items-center justify-center shadow-inner"
                            style={{
                              gridRowStart: rowStart,
                              gridRowEnd: rowStart + rowSpan,
                              gridColumnStart: teamIdx + 2,
                              gridColumnEnd: teamIdx + 3,
                            }}
                          >
                            <span className="text-[9px] font-bold text-slate-850 tracking-wider text-center px-1 uppercase leading-tight font-sans">
                              Soltar {formatHour(dragOverHour)} - {formatHour(dragOverHour + draggingTask.duration)}
                            </span>
                          </div>
                        );
                      })()
                    )}

                    {/* Hours being chosen for a new task */}
                    {createRange && (
                      <div
                        id="create-range-preview"
                        className="border-2 border-indigo-500 bg-indigo-100/70 rounded-xl pointer-events-none z-20 mx-1 flex items-center justify-center"
                        style={{
                          gridRow: `${Math.round((createRange.startHour - 6.0) * 2) + 3} / span ${Math.round(createRange.duration * 2)}`,
                          gridColumn: `${displayTeams.findIndex((t) => t.id === createRange.teamId) + 2}`,
                        }}
                      >
                        <span className="text-[10px] font-bold text-indigo-800 font-sans leading-none">
                          {formatHour(createRange.startHour)} - {formatHour(createRange.startHour + createRange.duration)}
                        </span>
                      </div>
                    )}

                    {/* 4. Display of active task card layers */}
                    {(() => {
                      const layouts = computeTaskLayouts(filteredTasksForDay as Task[]);
                      return filteredTasksForDay.map((task) => {
                        const layout = layouts[task.id] || { colIdx: 0, totalCols: 1 };
                        return (
                          <TaskCard
                            key={task.id}
                            task={task as Task}
                            colIdx={layout.colIdx}
                            totalCols={layout.totalCols}
                          />
                        );
                      });
                    })()}

                  </div>
                </div>
              );
            })()}
          </div>
          
        </div>

      </div>

      {/* Painel do Desenvolvedor (apenas em desenvolvimento) */}
      {process.env.NODE_ENV === 'development' && (
      <div className="mt-8 pt-6 border-t border-slate-200 bg-slate-50 rounded-2xl p-6" id="developer-dashboard-panel">
        <div className="max-w-7xl mx-auto">
          {/* Header do Painel */}
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              Painel do Desenvolvedor
            </h3>
          </div>

          {/* Paleta de Cores e Legenda */}
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden mb-6" id="dev-colors-panel">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              <Palette size={14} className="text-slate-500" />
              <span className="text-xs font-semibold text-slate-700">Legenda de Cores do Sistema & Calendário</span>
            </div>
            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {Object.entries(COLOR_CLASSES).map(([colorKey, classes]) => {
                let description = 'Uso Geral';
                if (colorKey === 'sky') description = 'Atendimento Único';
                if (colorKey === 'emerald') description = 'Recorrência Semanal';
                if (colorKey === 'indigo') description = 'Uso Geral / Indefinido';
                if (colorKey === 'violet') description = 'Uso Geral / Indefinido';
                if (colorKey === 'amber') description = 'Recorrência Mensal';
                if (colorKey === 'rose') description = 'Recorrência Quinzenal';
                if (colorKey === 'slate') description = 'Indefinido / Padrão';
                if (colorKey === 'teal') description = 'Equipe Delta (Padrão)';
                if (colorKey === 'fuchsia') description = 'Serviço Especial';

                return (
                  <div key={colorKey} className={`p-2.5 rounded-xl border ${classes.bg} flex flex-col gap-1 transition shadow-2xs`}>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${classes.accent}`} />
                      <span className="text-[10px] font-bold uppercase tracking-wider font-mono">{colorKey}</span>
                    </div>
                    <span className="text-[11px] text-slate-600 font-sans leading-tight font-medium mt-0.5">{description}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabs Navigation */}
          <div
            ref={devTabsRef}
            onDragStart={(e) => e.preventDefault()}
            style={{ touchAction: 'pan-x pan-y', userSelect: 'none' }}
            className={`flex border-b border-slate-200 mb-6 gap-1 overflow-x-auto select-none scrollbar-none transition-colors ${
              isDraggingDevTabs ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            id="dev-board-tabs"
          >
            <button
              onClick={() => setActiveDevTab('tasks')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'tasks'
                  ? 'border-sky-500 text-sky-700 bg-sky-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Tarefas Comuns ({storeTasks.length})
            </button>
            <button
              onClick={() => setActiveDevTab('recurrent')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'recurrent'
                  ? 'border-indigo-500 text-indigo-700 bg-indigo-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Tarefas Recorrentes ({storeRecurrentTasks.length})
            </button>
            <button
              onClick={() => setActiveDevTab('team_day_employees')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'team_day_employees'
                  ? 'border-violet-500 text-violet-700 bg-violet-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Escala Ativa (TeamDayEmployees)
            </button>
            <button
              onClick={() => setActiveDevTab('clients')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'clients'
                  ? 'border-amber-500 text-amber-700 bg-amber-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Clientes ({storeClients.length})
            </button>
            <button
              onClick={() => setActiveDevTab('employees')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'employees'
                  ? 'border-teal-500 text-teal-700 bg-teal-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Empregados ({storeEmployees.length})
            </button>
            <button
              onClick={() => setActiveDevTab('historical')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'historical'
                  ? 'border-emerald-500 text-emerald-700 bg-emerald-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Histórico / Concluídos ({historicalTasks.length})
            </button>
            <button
              onClick={() => setActiveDevTab('team_day_employees_history')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'team_day_employees_history'
                  ? 'border-fuchsia-500 text-fuchsia-700 bg-fuchsia-50/40 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Escala do Histórico ({teamDayEmployeesHistory.length})
            </button>
            <button
              id="dev-tab-closed-months"
              onClick={() => setActiveDevTab('closed_months')}
              className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                activeDevTab === 'closed_months'
                  ? 'border-slate-700 text-slate-800 bg-slate-100/60 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              Meses Fechados ({storeClosedMonths.length})
            </button>
          </div>

          <div>
            {/* Task Store State Tab */}
            {activeDevTab === 'tasks' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-tasks-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-sky-700 bg-sky-50 rounded-md border border-sky-200">
                      tasks ({storeTasks.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Tarefas Sem Recorrência</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(storeTasks, setCopiedTasks)}
                    id="btn-copy-tasks"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedTasks ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {storeTasks.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhuma tarefa comum cadastrada no store.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(storeTasks, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Recurrent Task Store State Tab */}
            {activeDevTab === 'recurrent' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-recurrent-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-indigo-700 bg-indigo-50 rounded-md border border-indigo-200">
                      recurrentTasks ({storeRecurrentTasks.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Tarefas Recorrentes (Modelo)</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(storeRecurrentTasks, setCopiedRecurrent)}
                    id="btn-copy-recurrent"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedRecurrent ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {storeRecurrentTasks.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhuma tarefa recorrente cadastrada no store.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(storeRecurrentTasks, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Historical Task State Tab */}
            {activeDevTab === 'historical' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-historical-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-emerald-700 bg-emerald-50 rounded-md border border-emerald-200">
                      historicalTasks ({historicalTasks.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Histórico / Concluídos</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(historicalTasks, setCopiedHistorical)}
                    id="btn-copy-historical"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedHistorical ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {historicalTasks.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhuma tarefa no histórico.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(historicalTasks, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TeamDayEmployees State Tab */}
            {activeDevTab === 'team_day_employees' && (
              <div className="flex flex-col gap-4 animate-in fade-in duration-150">
                <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden" id="dev-team-day-employees-panel">
                  <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-violet-700 bg-violet-50 rounded-md border border-violet-200">
                        TeamDayEmployees ({computedTeamDayEmployees.length})
                      </span>
                      <span className="text-xs font-medium text-slate-600">Escala Ativa / Gerada (TeamDayEmployees)</span>
                    </div>
                    <button
                      onClick={() => handleCopyTasks(computedTeamDayEmployees, setCopiedTeamDayEmployees)}
                      id="btn-copy-team-day-employees"
                      className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                    >
                      {copiedTeamDayEmployees ? 'Copiado!' : 'Copiar JSON'}
                    </button>
                  </div>
                  <div className="p-4">
                    {computedTeamDayEmployees.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhuma escala cadastrada.</p>
                    ) : (
                      <div className="relative">
                        <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                          {JSON.stringify(computedTeamDayEmployees, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Escala do Histórico (TeamDayEmployeesHistory) State Tab */}
            {activeDevTab === 'team_day_employees_history' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-team-day-employees-history-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-fuchsia-700 bg-fuchsia-50 rounded-md border border-fuchsia-200">
                      TeamDayEmployeesHistory ({teamDayEmployeesHistory.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Escala do Histórico (Escalas Congeladas por Dia)</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(teamDayEmployeesHistory, setCopiedTeamDayEmployeesHistory)}
                    id="btn-copy-team-day-employees-history"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedTeamDayEmployeesHistory ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {teamDayEmployeesHistory.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhum histórico de escala congelada (meses fechados).</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(teamDayEmployeesHistory, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Closed Months State Tab */}
            {activeDevTab === 'closed_months' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-closed-months-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-slate-700 bg-slate-100 rounded-md border border-slate-300">
                      closedMonths ({storeClosedMonths.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Meses Fechados (Dias no Histórico)</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(storeClosedMonths, setCopiedClosedMonths)}
                    id="btn-copy-closed-months"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedClosedMonths ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {storeClosedMonths.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhum mês fechado.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(storeClosedMonths, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Clients State Tab */}
            {activeDevTab === 'clients' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-clients-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-amber-700 bg-amber-50 rounded-md border border-amber-200">
                      clients ({storeClients.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Clientes Cadastrados</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(storeClients, setCopiedClients)}
                    id="btn-copy-clients"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedClients ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {storeClients.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhum cliente cadastrado.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(storeClients, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Employees State Tab */}
            {activeDevTab === 'employees' && (
              <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden animate-in fade-in duration-150" id="dev-employees-panel">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold font-mono text-teal-700 bg-teal-50 rounded-md border border-teal-200">
                      employees ({storeEmployees.length})
                    </span>
                    <span className="text-xs font-medium text-slate-600">Empregados Cadastrados</span>
                  </div>
                  <button
                    onClick={() => handleCopyTasks(storeEmployees, setCopiedEmployees)}
                    id="btn-copy-employees"
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  >
                    {copiedEmployees ? 'Copiado!' : 'Copiar JSON'}
                  </button>
                </div>
                <div className="p-4">
                  {storeEmployees.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhum empregado cadastrado.</p>
                  ) : (
                    <div className="relative">
                      <pre className="font-mono text-[11px] text-slate-700 bg-slate-950/5 p-3 rounded-lg overflow-auto max-h-96 leading-relaxed border border-slate-100">
                        {JSON.stringify(storeEmployees, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Single task or recurrence? Asked when creating and when editing, moving or resizing a recurrence's card */}
      <TaskChoiceModal
        isOpen={isCreateChoiceModalOpen || isChoiceModalOpen}
        date={selectedDate}
        {...(isCreateChoiceModalOpen
          ? {
              actionType: TaskChoiceAction.Create,
              onClose: () => setIsCreateChoiceModalOpen(false),
              onSelectChoice: handleCreateChoiceSelect,
              teamName: teams.find((t) => t.id === modalDefaultTeamId)?.name,
              startHour: modalDefaultHour,
              duration: modalDefaultDuration,
            }
          : {
              actionType: choiceModalAction,
              // A move can change the team, the time or both: only what changed is highlighted
              ...(choiceModalAction === TaskChoiceAction.Move && pendingChange && {
                teamChanged: (pendingChange.task.teamId || null) !== (choiceModalTask?.teamId || null),
                timeChanged: pendingChange.task.startHour !== choiceModalTask?.startHour,
              }),
              onClose: handleChoiceCancel,
              onSelectChoice: handleChoiceSelect,
              teamName: choiceModalTeamName,
              startHour: choiceModalStartHour,
              duration: choiceModalDuration,
              clientName: choiceModalClientName,
              isRecurrent: choiceModalIsRecurrent,
              recurrenceType: choiceModalRecurrenceType,
              recurrenceWeekdays: choiceModalRecurrenceWeekdays,
              recurrenceDate: resolvedRecurrentTask?.date,
            })}
      />

      {/* Adding / Editing Modal dialog wrapper */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        task={modalEditTask}
        teams={teams}
        clients={clients}
        defaultDate={selectedDate}
        defaultTeamId={modalDefaultTeamId}
        defaultHour={modalDefaultHour}
        defaultDuration={modalDefaultDuration}
        exceptRecurrentTasks={exceptRecurrentTasks}
        readOnly={isReadOnly}
      />

      <SingleTaskModal
        isOpen={isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        task={modalEditTask}
        teams={teams}
        clients={clients}
        defaultDate={selectedDate}
        defaultTeamId={modalDefaultTeamId}
        defaultHour={modalDefaultHour}
        defaultDuration={modalDefaultDuration}
        readOnly={isReadOnly}
      />

      <TeamMembersModal
        isOpen={activeTeamForMembers !== null}
        onClose={() => setActiveTeamForMembers(null)}
        team={activeTeamForMembers ? {
          ...activeTeamForMembers,
          employeeIds: getTeamMembersForDate(selectedDate, activeTeamForMembers.id)
        } : null}
        employees={employees}
        employeeAllocations={activeTeamForMembers ? (() => {
          const allocations: Record<string, string> = {};
          teams.forEach((t) => {
            if (t.id !== activeTeamForMembers.id) {
              const ids = getTeamMembersForDate(selectedDate, t.id);
              ids.forEach((empId) => {
                allocations[empId] = t.name;
              });
            }
          });
          return allocations;
        })() : {}}
        onSave={(teamId, employeeIds) => {
          handleSaveTeamMembersForDate(selectedDate, teamId, employeeIds);
          setActiveTeamForMembers(null);
        }}
      />
    </>
  );
}
