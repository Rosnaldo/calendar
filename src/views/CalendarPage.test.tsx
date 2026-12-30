import { render, fireEvent, act } from '@testing-library/react';
import CalendarPage from './CalendarPage';
import { buildTask, buildRecurrentTask } from '../utils';
import { useApp } from '../context/AppContext';
import { useTaskStore } from '../store/useTaskStore';
import { Weekday } from '../types';
import { useSession } from '../lib/session';

// Mock the custom context hook
jest.mock('../context/AppContext', () => ({
  useApp: jest.fn(),
}));

// Mock the custom store hook
jest.mock('../store/useTaskStore', () => ({
  useTaskStore: jest.fn(),
}));

beforeEach(() => useSession.setState({ loggedIn: true }));

describe('CalendarPage - Teste de Renderização do Calendário com Mock Builders', () => {
  const mockTasks = [
    buildTask({
      id: 'test-task-unique-1',
      teamId: 'team-1',
      date: '2026-07-17',
      startHour: 8.5,
      duration: 2.0,
      clientId: 'client-1',
      clientNotes: 'Clean-up task 1',
    }),
    buildTask({
      id: 'test-task-unique-2',
      teamId: 'team-2',
      date: '2026-07-17',
      startHour: 11.5,
      duration: 2.5,
      clientId: 'client-2',
      clientNotes: 'Clean-up task 2',
      isSubstitutionTask: true,
      recurrentTaskId: 'recurrent-1',
      originalDate: '2026-07-17'
    }),
    buildRecurrentTask({
      id: 'test-task-weekly-recurrent',
      teamId: 'team-1',
      date: '2026-07-17',
      startHour: 9.0,
      duration: 1.5,
      clientId: 'client-1',
      clientNotes: 'Weekly recurring cleanup',
      isRecurrent: true,
      recurrenceType: 'semanal',
      recurrenceWeekdays: [Weekday.Friday]
    }),
    buildRecurrentTask({
      id: 'test-task-quinzenal-recurrent',
      teamId: 'team-2',
      date: '2026-07-17',
      startHour: 14.0,
      duration: 2.0,
      clientId: 'client-2',
      clientNotes: 'Quinzenal recurring cleanup',
      isRecurrent: true,
      recurrenceType: 'quinzenal',
      recurrenceWeekdays: [Weekday.Friday]
    }),
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock implementation for useApp
    (useApp as jest.Mock).mockReturnValue({
      navigateDay: jest.fn(),
      setToday: jest.fn(),
      selectedDate: '2026-07-17',
      setSelectedDate: jest.fn(),
      isPastDay: false,
      setModalEditTask: jest.fn(),
      setModalDefaultTeamId: jest.fn(),
      setModalDefaultHour: jest.fn(),
      setIsSingleModalOpen: jest.fn(),
      setIsModalOpen: jest.fn(),
      timelineGridRef: { current: null },
      teams: [
        { id: 'team-1', name: 'Equipe Alfa', color: 'sky' },
        { id: 'team-2', name: 'Equipe Beta', color: 'amber' },
      ],
      dragOverTeamId: null,
      dragOverHour: null,
      setDragOverTeamId: jest.fn(),
      setDragOverHour: jest.fn(),
      draggingTask: null,
      handleDropRow: jest.fn(),
      filteredTasksForDay: mockTasks,
      handleDragStart: jest.fn(),
      handleDragEnd: jest.fn(),
      triggerEditTask: jest.fn(),
      resizingTaskId: null,
      handleResizeStart: jest.fn(),
      justResizedTaskIdRef: { current: false },
      clients: [
        { id: 'client-1', name: 'Cliente Residencial' },
        { id: 'client-2', name: 'Cliente Comercial' },
      ],
      employees: [
        { id: 'emp-1', name: 'João Silva', color: 'indigo' },
        { id: 'emp-2', name: 'Maria Souza', color: 'pink' },
      ],
      getTeamMembersForDate: jest.fn().mockReturnValue([]),
      handleSaveTeamMembersForDate: jest.fn(),
      resetTeamMembersByDate: jest.fn(),
      historicalTasks: [],
      setHistoricalTasks: jest.fn(),
      teamDayEmployeesHistory: [],
      concludedDays: [],
      setConcludedDays: jest.fn(),
      addToast: jest.fn(),
      setTodayDate: jest.fn(),
      handleDropUnassign: jest.fn(),
      handleDeleteTask: jest.fn(),
      TODAY_DATE: '2026-07-17',
      tasks: mockTasks,
    });

    // Mock implementation for useTaskStore
    (useTaskStore as any).mockImplementation((selector: any) => {
      const state = {
        tasks: mockTasks,
        recurrentTasks: [],
        setTasks: jest.fn(),
        setRecurrentTasks: jest.fn(),
      };
      return selector(state);
    });
  });

  it('deve cravar o dia 17/07/2026 como data de hoje e renderizar quatro componentes de task com seus respectivos IDs (2 originais + 2 recorrentes)', () => {
    // Render the CalendarPage
    const { container } = render(<CalendarPage />);

    // Assert that card 1 is rendered correctly in the DOM
    const card1 = container.querySelector('#task-card-test-task-unique-1');
    expect(card1).toBeInTheDocument();
    
    // Assert that card 2 is rendered correctly in the DOM
    const card2 = container.querySelector('#task-card-test-task-unique-2');
    expect(card2).toBeInTheDocument();

    // Assert that the two new recurrent task cards are rendered correctly in the DOM
    const cardWeekly = container.querySelector('#task-card-test-task-weekly-recurrent');
    expect(cardWeekly).toBeInTheDocument();
    // weekly uses emerald
    expect(cardWeekly).toHaveClass('bg-emerald-50');

    const cardQuinzenal = container.querySelector('#task-card-test-task-quinzenal-recurrent');
    expect(cardQuinzenal).toBeInTheDocument();
    // quinzenal uses rose now
    expect(cardQuinzenal).toHaveClass('bg-rose-50');
  });

  it('a tooltip mostra o calendário de visualização da recorrência, sem cancelamentos e substituições', () => {
    const { container } = render(<CalendarPage />);
    const card = container.querySelector('#task-card-test-task-weekly-recurrent')!;
    act(() => {
      fireEvent.mouseEnter(card);
    });

    const calendar = document.querySelector('#tooltip-calendar-test-task-weekly-recurrent');
    expect(calendar).toBeInTheDocument();
    // Weekly on Fridays from 17/07: 24/07 is scheduled, 23/07 is not
    const day = (d: string) =>
      Array.from(calendar!.querySelectorAll('button')).find((b) => b.getAttribute('title')?.startsWith(d));
    expect(day('24/7/2026')).toHaveClass('bg-slate-800');
    expect(day('23/7/2026')).not.toHaveClass('bg-slate-800');

    expect(document.querySelector('#summary-exceptions')).not.toBeInTheDocument();
    expect(document.querySelector('.tooltip-scroll-container')).toHaveClass('touch-none');
  });

  it('clicar num dia do calendário da tooltip leva o calendário do app a esse dia', () => {
    const { container } = render(<CalendarPage />);
    const card = container.querySelector('#task-card-test-task-weekly-recurrent')!;
    act(() => {
      fireEvent.mouseEnter(card);
    });
    const calendar = document.querySelector('#tooltip-calendar-test-task-weekly-recurrent')!;
    const day = (d: string) =>
      Array.from(calendar.querySelectorAll('button')).find((b) => b.getAttribute('title')?.startsWith(d))!;

    // Any day, scheduled or not
    expect(day('24/7/2026').getAttribute('title')).toContain('Clique para ir ao dia');
    expect(day('24/7/2026')).toHaveClass('cursor-pointer');
    fireEvent.click(day('23/7/2026'));

    const { setSelectedDate, triggerEditTask } = (useApp as jest.Mock).mock.results[0].value;
    expect(setSelectedDate).toHaveBeenCalledWith('2026-07-23');
    // The click does not reach the card (which would open its edit modal), and the tooltip closes
    expect(triggerEditTask).not.toHaveBeenCalled();
    expect(document.querySelector('#tooltip-calendar-test-task-weekly-recurrent')).not.toBeInTheDocument();
  });

  it('num dia de mês fechado, a tooltip não mostra o calendário', () => {
    (useApp as jest.Mock).mockReturnValue({
      ...(useApp as jest.Mock)(),
      isDateClosed: (date: string) => date.startsWith('2026-07'),
      historicalTasks: [{ id: 'hist-1', teamId: 'team-1', date: '2026-07-17', startHour: 9, duration: 2, isRecurrent: true, employees: [] }],
    });
    const { container } = render(<CalendarPage />);
    const card = container.querySelector('#task-card-hist-1')!;
    act(() => {
      fireEvent.mouseEnter(card);
    });
    expect(document.querySelector('.tooltip-scroll-container')).toBeInTheDocument();
    expect(document.querySelector('[id^="tooltip-calendar-"]')).not.toBeInTheDocument();
  });

  it('só o nome do cliente abre a edição: clicar no resto do card não abre', () => {
    const { container } = render(<CalendarPage />);
    const card = container.querySelector('#task-card-test-task-unique-1')!;
    fireEvent.click(card);
    expect(document.querySelector('#single-task-client-select')).not.toBeInTheDocument();

    const name = card.querySelector('[role="button"]')!;
    expect(name.getAttribute('title')).toContain('clique para editar');
    fireEvent.click(name);
    expect(document.querySelector('#single-task-client-select')).toBeInTheDocument();
  });

  it('o nome do cliente abre a edição pelo teclado', () => {
    const { container } = render(<CalendarPage />);
    const name = container.querySelector('#task-card-test-task-unique-1 [role="button"]')!;
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(document.querySelector('#single-task-client-select')).toBeInTheDocument();
  });

  describe('toque: segurar 1 segundo para arrastar ou redimensionar', () => {
    const pointer = (type: string, clientY: number, pointerType: string) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, button: 0 });
      Object.assign(ev, { pointerId: 1, pointerType });
      return ev;
    };
    const touch = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      act(() => jest.runOnlyPendingTimers());
      jest.useRealTimers();
    });

    it('um toque rápido no nome do cliente não arrasta: o clique abre a edição', () => {
      const { container } = render(<CalendarPage />);
      const card = container.querySelector('#task-card-test-task-unique-1')!;
      const name = card.querySelector('[role="button"]')!;
      fireEvent.touchStart(name, touch(10, 10));
      act(() => jest.advanceTimersByTime(500));
      fireEvent.touchEnd(name, touch(10, 10));
      fireEvent.click(name);
      act(() => jest.advanceTimersByTime(1000));
      expect(card).not.toHaveClass('opacity-40');
      expect(document.querySelector('#single-task-client-select')).toBeInTheDocument();
    });

    it('segurar 1 segundo começa o arrasto, e o clique seguinte não abre a edição', () => {
      const { container } = render(<CalendarPage />);
      const card = container.querySelector('#task-card-test-task-unique-1')!;
      fireEvent.touchStart(card, touch(10, 10));
      act(() => jest.advanceTimersByTime(999));
      expect(card).not.toHaveClass('opacity-40');
      act(() => jest.advanceTimersByTime(1));
      // Dragging: the card is dimmed
      expect(card).toHaveClass('opacity-40');
      expect(card).toHaveClass('ring-slate-800');

      // Released without moving: the drag ends, and the click (on the name) does not open the edit form
      fireEvent.touchEnd(card, touch(10, 10));
      fireEvent.click(card.querySelector('[role="button"]')!);
      expect(card).not.toHaveClass('opacity-40');
      expect(document.querySelector('#single-task-client-select')).not.toBeInTheDocument();
    });

    it('mover o dedo antes de 1 segundo rola a página em vez de arrastar', () => {
      const { container } = render(<CalendarPage />);
      const card = container.querySelector('#task-card-test-task-unique-1')!;
      fireEvent.touchStart(card, touch(10, 10));
      fireEvent.touchMove(card, touch(10, 40));
      act(() => jest.advanceTimersByTime(1500));
      expect(card).not.toHaveClass('opacity-40');
    });

    it('a alça de redimensionar espera 1 segundo no toque, e responde na hora com o mouse', () => {
      const setup = () => {
        const { container, unmount } = render(<CalendarPage />);
        const card = container.querySelector('#task-card-test-task-unique-1')!;
        const bottom = card.querySelector('[title="Arraste para alterar a duração"]')!;
        return { bottom, unmount, resizing: () => card.classList.contains('cursor-ns-resize') };
      };

      let view = setup();
      fireEvent(view.bottom, pointer('pointerdown', 100, 'touch'));
      act(() => jest.advanceTimersByTime(999));
      expect(view.resizing()).toBe(false);
      act(() => jest.advanceTimersByTime(1));
      expect(view.resizing()).toBe(true);
      view.unmount();

      // Moving before the hold ends cancels it
      view = setup();
      fireEvent(view.bottom, pointer('pointerdown', 100, 'touch'));
      fireEvent(window, pointer('pointermove', 130, 'touch'));
      act(() => jest.advanceTimersByTime(1500));
      expect(view.resizing()).toBe(false);
      view.unmount();

      // The mouse resizes at once
      view = setup();
      fireEvent(view.bottom, pointer('pointerdown', 100, 'mouse'));
      expect(view.resizing()).toBe(true);
    });
  });

  describe('segurar e arrastar num horário vazio cria com o intervalo escolhido', () => {
    const pointer = (type: string, clientY: number, pointerType = 'mouse') => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, button: 0 });
      Object.assign(ev, { pointerId: 1, pointerType });
      return ev;
    };
    const cell = (hour: number, team = 'team-1') =>
      document.querySelector<HTMLElement>(`[data-team-id="${team}"][data-slot-hour="${hour}"]`)!;
    // Each half hour is 24px tall, from 06:00 at 0
    const yOf = (hour: number) => (hour - 6) * 48 + 12;
    const preview = () => document.querySelector('#create-range-preview');
    const selected = () => Array.from(document.querySelectorAll('select')).map((s) => s.value);

    beforeEach(() => {
      jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const slot = (this as HTMLElement).dataset?.slotHour;
        const top = slot ? (Number(slot) - 6) * 48 : 0;
        return { top, bottom: top + 24, left: 0, right: 0, width: 0, height: 24, x: 0, y: top } as DOMRect;
      });
    });
    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    const drag = (from: number, to: number) => {
      fireEvent(cell(from), pointer('pointerdown', yOf(from)));
      fireEvent(window, pointer('pointermove', yOf(to)));
    };

    it.each([
      ['para baixo', 14, 16],
      ['para cima', 16, 14],
    ])('com o mouse, %s', (_, from, to) => {
      render(<CalendarPage />);
      drag(from, to);
      expect(preview()).toHaveTextContent('14:00 - 16:30');
      fireEvent(window, pointer('pointerup', yOf(to)));
      expect(preview()).not.toBeInTheDocument();
      expect(document.evaluate("//h2[.='Criação']", document, null, 9, null).singleNodeValue).toBeTruthy();
      expect(document.body).toHaveTextContent('14:00 - 16:30');

      fireEvent.click(document.evaluate("//button[.='Única']", document, null, 9, null).singleNodeValue as Element);
      const values = selected();
      expect(values).toContain('14');
      expect(values).toContain('2.5');
    });

    it('a regra de recorrência também recebe o intervalo, e um clique simples volta a 1 hora', () => {
      render(<CalendarPage />);
      const choose = (label: string) =>
        fireEvent.click(document.evaluate(`//button[.='${label}']`, document, null, 9, null).singleNodeValue as Element);
      drag(14, 15.5);
      fireEvent(window, pointer('pointerup', yOf(15.5)));
      choose('Recorrente');
      expect(selected()).toEqual(expect.arrayContaining(['14', '2']));
      choose('Cancelar');

      fireEvent(cell(10), pointer('pointerdown', yOf(10)));
      fireEvent(window, pointer('pointerup', yOf(10)));
      expect(document.evaluate("//h2[.='Criação']", document, null, 9, null).singleNodeValue).toBeNull(); // left to the click
      fireEvent.click(cell(10));
      expect(document.body).toHaveTextContent('10:00 - 11:00');
    });

    it('no toque, só depois de segurar 1 segundo; mover antes rola a página', () => {
      jest.useFakeTimers();
      render(<CalendarPage />);
      fireEvent(cell(14), pointer('pointerdown', yOf(14), 'touch'));
      fireEvent(window, pointer('pointermove', yOf(15), 'touch'));
      act(() => jest.advanceTimersByTime(1500));
      expect(preview()).not.toBeInTheDocument();

      fireEvent(cell(14), pointer('pointerdown', yOf(14), 'touch'));
      act(() => jest.advanceTimersByTime(1000));
      expect(preview()).toHaveTextContent('14:00 - 14:30');
      const scroll = new Event('touchmove', { bubbles: true, cancelable: true });
      fireEvent(window, scroll);
      expect(scroll.defaultPrevented).toBe(true);
      fireEvent(window, pointer('pointermove', yOf(15), 'touch'));
      fireEvent(window, pointer('pointerup', yOf(15), 'touch'));
      expect(document.body).toHaveTextContent('14:00 - 15:30');
    });

    it('visitante não cria', () => {
      act(() => useSession.setState({ loggedIn: false }));
      render(<CalendarPage />);
      drag(14, 16);
      expect(preview()).not.toBeInTheDocument();
    });
  });
});
