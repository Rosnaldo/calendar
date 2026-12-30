import { render, screen, fireEvent } from '@testing-library/react';
import RecurrentRulesModal from './TaskModal';
import { Weekday } from '../../types';
import { useApp } from '../../context/AppContext';

// Mock AppContext
jest.mock('../../context/AppContext', () => ({
  useApp: jest.fn(),
}));

describe('RecurrentRulesModal - Step 2 Pre-selection Test', () => {
  const mockClients = [
    { id: 'client-1', name: 'Cliente Residencial' }
  ];
  const mockTeams = [
    { id: 'team-1', name: 'Equipe Alfa', color: 'sky', slug: 'equipe-alfa' }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    (useApp as jest.Mock).mockReturnValue({
      TODAY_DATE: '2026-07-17',
      isDateClosed: (date: string) => date < '2026-07-01', // months up to June are closed
    });
  });

  it('no modal de recorrencia step 2, sendo semana, deve vir ja com o botao equivalente ao dia da semana ja pre selecionado', () => {
    const handleSave = jest.fn();
    const handleClose = jest.fn();

    // Render the modal. Friday is index 5. Default date 2026-07-17 is a Friday.
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={handleClose}
        onSave={handleSave}
        task={null}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17" // Friday
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

    // Verify we are on Step 1. Select the client.
    const clientSelect = container.querySelector('#client-select');
    expect(clientSelect).toBeInTheDocument();
    fireEvent.change(clientSelect!, { target: { value: 'client-1' } });

    // Click "Avançar" button to go to Step 2
    const avanzarBtn = screen.getByText(/Avançar/i);
    expect(avanzarBtn).toBeInTheDocument();
    fireEvent.click(avanzarBtn);

    // Now we should be on Step 2. Verify that Step 2 content is shown.
    const frequencyBtnSemanal = container.querySelector('#frequency-btn-semanal');
    expect(frequencyBtnSemanal).toBeInTheDocument();
    // Since recurrenceType defaults to 'semanal', verify it is active (e.g. has class bg-slate-800)
    expect(frequencyBtnSemanal).toHaveClass('bg-slate-800');

    // Verify the Friday button is pre-selected (having bg-slate-800 indicating selected)
    const FridayBtn = container.querySelector(`#weekday-btn-${Weekday.Friday}`);
    expect(FridayBtn).toBeInTheDocument();
    expect(FridayBtn).toHaveClass('bg-slate-800');
  });

  it('no step 3, os dias de semana selecionados sao renderizados como agendados exceto os anteriores a data inicial, e permite cancelar clicando', () => {
    const handleSave = jest.fn();
    const handleClose = jest.fn();

    // Render modal starting on July 17th, 2026 (a Friday)
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={handleClose}
        onSave={handleSave}
        task={null}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17" // Friday
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

    // Step 1: Select client and click "Avançar"
    const clientSelect = container.querySelector('#client-select');
    fireEvent.change(clientSelect!, { target: { value: 'client-1' } });
    fireEvent.click(screen.getByText(/Avançar/i));

    // Step 2: Already has Friday pre-selected. Click "Avançar" to go to Step 3 (Exceções)
    fireEvent.click(screen.getByText(/Avançar/i));

    // Step 3: a single section, open from the start; no substitution section
    expect(container.querySelector('#btn-toggle-exclusao')).not.toBeInTheDocument();
    expect(container.querySelector('#substituicao-section')).not.toBeInTheDocument();

    // Check that the exclusion calendar is rendered
    const exclusionCalendar = container.querySelector('#inline-calendar-exclusion');
    expect(exclusionCalendar).toBeInTheDocument();

    // July 10th, 2026 is a Friday but it is BEFORE the task start date (July 17th).
    // So it is a "past day" relative to the recurrence, and should NOT be scheduled/active.
    const buttonJuly10 = screen.getAllByRole('button').find(btn => 
      btn.getAttribute('title')?.startsWith('10/7/2026')
    );
    expect(buttonJuly10).toBeInTheDocument();
    expect(buttonJuly10).not.toHaveClass('bg-slate-800'); // NOT scheduled
    expect(buttonJuly10).toHaveClass('text-slate-400'); // normal style

    // July 17th, 2026 (Start date) and July 24th, 2026 (Next Friday) are on or after start date.
    // They should be scheduled/active (has bg-slate-800).
    const buttonJuly17 = screen.getAllByRole('button').find(btn => 
      btn.getAttribute('title')?.startsWith('17/7/2026')
    );
    const buttonJuly24 = screen.getAllByRole('button').find(btn => 
      btn.getAttribute('title')?.startsWith('24/7/2026')
    );

    expect(buttonJuly17).toBeInTheDocument();
    expect(buttonJuly24).toBeInTheDocument();
    expect(buttonJuly17).toHaveClass('bg-slate-800');
    expect(buttonJuly24).toHaveClass('bg-slate-800');

    // Now let's cancel July 24th by clicking on it
    fireEvent.click(buttonJuly24!);

    // Verify its styling changes to the cancelled state (bg-rose-50 / text-rose-600)
    expect(buttonJuly24).toHaveClass('bg-rose-50');
    expect(buttonJuly24).toHaveClass('text-rose-600');
    expect(buttonJuly24).toHaveClass('line-through');

    // Only the calendar: no title, description or box of cancelled-date tags
    expect(screen.queryByText('Exclusão (Cancelar Ocorrências)')).not.toBeInTheDocument();
    expect(container.querySelector('#exclusao-badges-container')).not.toBeInTheDocument();
    expect(container.querySelector('#ex-badge-2026-07-24')).not.toBeInTheDocument();

    // Clicking it again reactivates it
    fireEvent.click(buttonJuly24!);
    expect(buttonJuly24).not.toHaveClass('line-through');
    expect(buttonJuly24).toHaveClass('bg-slate-800');
  });

  it('no step 3, um dia com substituição aparece como um dia normal, pode ser cancelado e a substituição é mantida ao salvar', () => {
    const handleSave = jest.fn().mockReturnValue(true);
    const handleClose = jest.fn();
    const substitution = { id: 'sub-1', taskId: 'substitution-task-recurrent-1-2026-07-24-abcde', date: '2026-07-24' };

    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={handleClose}
        onSave={handleSave}
        task={{
          id: 'task-recurrent-1',
          clientId: 'client-1',
          teamId: 'team-1',
          date: '2026-07-17',
          startHour: 9.0,
          duration: 2.0,
          clientNotes: '',
          isRecurrent: true as const,
          recurrenceType: 'semanal' as const,
          recurrenceWeekdays: [Weekday.Friday],
          employees: [],
          exceptions: { exclusions: [], substitutions: [substitution] },
        }}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17"
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));

    const exclCalendar = container.querySelector('#inline-calendar-exclusion');
    const buttonJuly24 = Array.from(exclCalendar!.querySelectorAll('button')).find(btn =>
      btn.getAttribute('title')?.startsWith('24/7/2026')
    );
    // Shown as a normal scheduled day
    expect(buttonJuly24).toHaveClass('bg-slate-800');
    expect(buttonJuly24).not.toHaveClass('border-orange-500');
    expect(buttonJuly24!.getAttribute('title')).toContain('Agendado (Clique para cancelar)');

    // It toggles like any other day
    fireEvent.click(buttonJuly24!);
    expect(buttonJuly24).toHaveClass('line-through');

    // Step 4 preview shows it cancelled
    fireEvent.click(screen.getByText(/Avançar/i));

    // The summary leaves out the frequency, cancellations and substitutions
    expect(container.querySelector('#summary-recurrence')).not.toBeInTheDocument();
    expect(container.querySelector('#summary-exceptions')).not.toBeInTheDocument();
    const preview = container.querySelector('#inline-calendar-preview');
    const previewJuly24 = Array.from(preview!.querySelectorAll('button')).find(btn =>
      btn.getAttribute('title')?.startsWith('24/7/2026')
    );
    expect(previewJuly24!.getAttribute('title')).toContain('Cancelamento Exceção');

    // Saving keeps both: the exclusion overrides the substitution on the calendar
    fireEvent.click(screen.getByText('Salvar'));
    expect(handleSave).toHaveBeenCalled();
    const saved = handleSave.mock.calls[0][0];
    expect(saved.exceptions.substitutions).toEqual([substitution]);
    expect(saved.exceptions.exclusions.map((e: { date: string }) => e.date)).toEqual(['2026-07-24']);
  });

  it('salva mantendo a substituição mesmo que o dia dela deixe de ser uma ocorrência da recorrência', () => {
    const handleSave = jest.fn().mockReturnValue(true);
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={handleSave}
        task={{
          id: 'task-recurrent-1',
          clientId: 'client-1',
          teamId: 'team-1',
          date: '2026-07-17',
          startHour: 9.0,
          duration: 2.0,
          clientNotes: '',
          isRecurrent: true as const,
          recurrenceType: 'semanal' as const,
          recurrenceWeekdays: [Weekday.Monday, Weekday.Friday],
          employees: [],
          exceptions: {
            exclusions: [],
            substitutions: [{ id: 'sub-1', taskId: 'substitution-task-recurrent-1-2026-07-20-abcde', date: '2026-07-20' }],
          },
        }}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17"
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

    // Step 2: drop Mondays, the weekday of the substituted 20/07
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(container.querySelector(`#weekday-btn-${Weekday.Monday}`)!);
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Salvar'));

    expect(handleSave).toHaveBeenCalled();
    const saved = handleSave.mock.calls[0][0];
    expect(saved.recurrenceWeekdays).toEqual([Weekday.Friday]);
    expect(saved.exceptions.substitutions).toEqual([expect.objectContaining({ date: '2026-07-20' })]);
  });

  it('ao salvar, descarta exclusões de dias que deixaram de ser ocorrências da recorrência', () => {
    const handleSave = jest.fn().mockReturnValue(true);
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={handleSave}
        task={{
          id: 'task-recurrent-1',
          clientId: 'client-1',
          teamId: 'team-1',
          date: '2026-07-17',
          startHour: 9.0,
          duration: 2.0,
          clientNotes: '',
          isRecurrent: true as const,
          recurrenceType: 'semanal' as const,
          recurrenceWeekdays: [Weekday.Monday, Weekday.Friday],
          employees: [],
          exceptions: {
            exclusions: [{ id: 'x1', date: '2026-07-20' }, { id: 'x2', date: '2026-07-24' }],
            substitutions: [],
          },
        }}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17"
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

    // Step 2: drop Mondays: the exclusion of Monday 20/07 no longer cancels anything
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(container.querySelector(`#weekday-btn-${Weekday.Monday}`)!);
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Salvar'));

    expect(handleSave).toHaveBeenCalled();
    const [saved, exclusionDates] = handleSave.mock.calls[0];
    expect(saved.exceptions.exclusions.map((e: { date: string }) => e.date)).toEqual(['2026-07-24']);
    expect(exclusionDates).toEqual(['2026-07-24']);
  });

  it('a seção Confirmar rola na vertical arrastando, com o mouse ou o toque; as outras seções não', async () => {
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={jest.fn()}
        task={null}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17"
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );
    const body = container.querySelector('#task-modal-body') as HTMLElement;
    const pointer = (type: string, clientY: number, pointerType: string) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, button: 0 });
      Object.assign(ev, { pointerId: 1, pointerType });
      return ev;
    };
    const drag = (pointerType: string) => {
      body.scrollTop = 100;
      fireEvent(body, pointer('pointerdown', 200, pointerType));
      fireEvent(body, pointer('pointermove', 160, pointerType));
      fireEvent(body, pointer('pointerup', 160, pointerType));
      return body.scrollTop;
    };

    // Step 1: no drag scrolling
    expect(body).not.toHaveClass('cursor-grab');
    expect(drag('mouse')).toBe(100);

    fireEvent.change(container.querySelector('#client-select')!, { target: { value: 'client-1' } });
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    expect(container.querySelector('#step-confirmar-container')).toBeInTheDocument();

    expect(body).toHaveClass('cursor-grab', 'touch-none');
    expect(drag('mouse')).toBe(140);
    expect(drag('touch')).toBe(140);

    // Let the drag's click guard expire, so it does not leak into later tests
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it('na recorrência quinzenal, permite escolher os dias da semana, que são salvos', () => {
    const handleSave = jest.fn().mockReturnValue(true);
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={handleSave}
        task={null}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17" // Friday
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );
    fireEvent.change(container.querySelector('#client-select')!, { target: { value: 'client-1' } });
    fireEvent.click(screen.getByText(/Avançar/i));

    fireEvent.click(container.querySelector('#frequency-btn-quinzenal')!);
    expect(container.querySelector('#recurrence-weekdays-selector')).toBeInTheDocument();
    expect(container.querySelector(`#weekday-btn-${Weekday.Friday}`)).toHaveClass('bg-slate-800');
    fireEvent.click(container.querySelector(`#weekday-btn-${Weekday.Monday}`)!);

    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Criar Regra'));
    const saved = handleSave.mock.calls[0][0];
    expect(saved.recurrenceType).toBe('quinzenal');
    expect(saved.recurrenceWeekdays).toEqual([Weekday.Monday, Weekday.Friday]);
  });

  it('na recorrência mensal, permite escolher os dias da semana da semana do mês da data do serviço', () => {
    const handleSave = jest.fn().mockReturnValue(true);
    const { container } = render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={handleSave}
        task={null}
        teams={mockTeams}
        clients={mockClients}
        defaultDate="2026-07-17" // Friday, 3rd week of the month
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );
    fireEvent.change(container.querySelector('#client-select')!, { target: { value: 'client-1' } });
    fireEvent.click(screen.getByText(/Avançar/i));

    fireEvent.click(container.querySelector('#frequency-btn-mensal')!);
    expect(container.querySelector('#recurrence-weekdays-selector')).toBeInTheDocument();
    fireEvent.click(container.querySelector(`#weekday-btn-${Weekday.Monday}`)!);

    fireEvent.click(screen.getByText(/Avançar/i));
    // Exceções: the 3rd Monday of July (20th) is scheduled, the 4th (27th) is not
    const day = (d: string) =>
      Array.from(container.querySelector('#inline-calendar-exclusion')!.querySelectorAll('button')).find((b) =>
        b.getAttribute('title')?.startsWith(d)
      )!;
    expect(day('20/7/2026').getAttribute('title')).toContain('Agendado');
    expect(day('27/7/2026').getAttribute('title')).not.toContain('Agendado');

    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Criar Regra'));
    const saved = handleSave.mock.calls[0][0];
    expect(saved.recurrenceType).toBe('mensal');
    expect(saved.recurrenceWeekdays).toEqual([Weekday.Monday, Weekday.Friday]);
  });

  describe('Substituições de ocorrências da recorrência', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-07-17T12:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('em Exceções, um dia fora das ocorrências alterna uma tarefa adicional, com legenda própria', () => {
      const handleSave = jest.fn().mockReturnValue(true);
      const { container } = render(
        <RecurrentRulesModal
          isOpen={true}
          onClose={jest.fn()}
          onSave={handleSave}
          task={null}
          teams={mockTeams}
          clients={mockClients}
          defaultDate="2026-07-17" // Friday; today is 17/07
          defaultTeamId="team-1"
          defaultHour={9.0}
          exceptRecurrentTasks={[]}
        />
      );
      fireEvent.change(container.querySelector('#client-select')!, { target: { value: 'client-1' } });
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText(/Avançar/i));

      expect(container.querySelector('#legend-addition')).toHaveTextContent('Adicional');
      const calendar = container.querySelector('#inline-calendar-exclusion')!;
      const day = (d: string) =>
        Array.from(calendar.querySelectorAll('button')).find((b) => b.getAttribute('title')?.startsWith(d))!;

      // Tuesday 21/07 is outside the occurrences: clicking adds an additional task, again removes it
      expect(day('21/7/2026').getAttribute('title')).toContain('Clique para adicionar uma tarefa');
      fireEvent.click(day('21/7/2026'));
      expect(day('21/7/2026')).toHaveClass('bg-sky-500');
      fireEvent.click(day('21/7/2026'));
      expect(day('21/7/2026')).not.toHaveClass('bg-sky-500');

      // A day of a closed month (June) can't get one; an earlier day of an open month can
      expect(day('30/6/2026')).toBeDisabled();
      expect(day('30/6/2026').getAttribute('title')).toContain('Mês fechado');
      expect(day('15/7/2026')).not.toBeDisabled();

      // An occurrence still toggles its exclusion, not an addition
      fireEvent.click(day('24/7/2026'));
      expect(day('24/7/2026')).toHaveClass('line-through');
      expect(day('24/7/2026')).not.toHaveClass('bg-sky-500');

      fireEvent.click(day('21/7/2026'));
      fireEvent.click(screen.getByText(/Avançar/i));
      const previewDay = Array.from(container.querySelector('#inline-calendar-preview')!.querySelectorAll('button'))
        .find((b) => b.getAttribute('title')?.startsWith('21/7/2026'))!;
      expect(previewDay).toHaveClass('bg-sky-500');
      expect(previewDay.getAttribute('title')).toContain('Tarefa Adicional');

      fireEvent.click(screen.getByText('Criar Regra'));
      const saved = handleSave.mock.calls[0][0];
      expect(saved.exceptions.substitutions).toEqual([expect.objectContaining({ date: '2026-07-21' })]);
      expect(saved.exceptions.exclusions.map((e: { date: string }) => e.date)).toEqual(['2026-07-24']);
    });

    it('uma substituição num dia que a recorrência passa a cobrir aparece como um dia normal nos calendários', () => {
      const handleSave = jest.fn().mockReturnValue(true);
      const { container } = render(
        <RecurrentRulesModal
          isOpen={true}
          onClose={jest.fn()}
          onSave={handleSave}
          task={{
            id: 'task-recurrent-1',
            clientId: 'client-1',
            teamId: 'team-1',
            date: '2026-07-17',
            startHour: 9.0,
            duration: 2.0,
            clientNotes: '',
            isRecurrent: true as const,
            recurrenceType: 'semanal' as const,
            recurrenceWeekdays: [Weekday.Friday],
            employees: [],
            exceptions: {
              exclusions: [],
              substitutions: [{ id: 'sub-1', taskId: 'substitution-task-recurrent-1-2026-07-21-abcde', date: '2026-07-21' }],
            },
          }}
          teams={mockTeams}
          clients={mockClients}
          defaultDate="2026-07-17"
          defaultTeamId="team-1"
          defaultHour={9.0}
          exceptRecurrentTasks={[]}
        />
      );
      const dayIn = (calendarId: string, d: string) =>
        Array.from(container.querySelector(calendarId)!.querySelectorAll('button')).find((b) =>
          b.getAttribute('title')?.startsWith(d)
        )!;

      // Before: Tuesday 21/07 is an additional day
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText(/Avançar/i));
      expect(dayIn('#inline-calendar-exclusion', '21/7/2026')).toHaveClass('bg-sky-500');

      // Step 2: Tuesdays join the recurrence
      fireEvent.click(screen.getByText('Data e Recorrência'));
      fireEvent.click(container.querySelector(`#weekday-btn-${Weekday.Tuesday}`)!);
      fireEvent.click(screen.getByText(/Avançar/i));

      // Exceções: a normal scheduled day
      const overlapped = dayIn('#inline-calendar-exclusion', '21/7/2026');
      expect(overlapped).toHaveClass('bg-slate-800');
      expect(overlapped).not.toHaveClass('bg-sky-500');
      expect(overlapped.getAttribute('title')).toContain('Agendado (Clique para cancelar)');

      // Confirmar: a normal scheduled day too
      fireEvent.click(screen.getByText(/Avançar/i));
      const previewDay = dayIn('#inline-calendar-preview', '21/7/2026');
      expect(previewDay).toHaveClass('bg-slate-800');
      expect(previewDay).not.toHaveClass('bg-sky-500');
      expect(previewDay.getAttribute('title')).toContain('Serviço Agendado');

      // Saving keeps the substitution, now in place of that occurrence
      fireEvent.click(screen.getByText('Salvar'));
      expect(handleSave.mock.calls[0][0].exceptions.substitutions).toEqual([expect.objectContaining({ date: '2026-07-21' })]);
    });

    it('no step 4 calendario teste um caso de semanal com data cancelada e data substituida', () => {
      const handleSave = jest.fn();
      const handleClose = jest.fn();

      const { container } = render(
        <RecurrentRulesModal
          isOpen={true}
          onClose={handleClose}
          onSave={handleSave}
          task={{
            id: 'task-recurrent-1',
            clientId: 'client-1',
            teamId: 'team-1',
            date: '2026-07-17',
            startHour: 9.0,
            duration: 2.0,
            clientNotes: '',
            isRecurrent: true as const,
            recurrenceType: 'semanal' as const,
            recurrenceWeekdays: [Weekday.Friday],
            employees: [],
            exceptions: {
              exclusions: [],
              substitutions: [{ id: 'sub-1', taskId: 'substitution-task-recurrent-1-2026-07-31-abcde', date: '2026-07-31' }],
            },
          }}
          teams={mockTeams}
          clients={mockClients}
          defaultDate="2026-07-17" // Friday
          defaultTeamId="team-1"
          defaultHour={9.0}
          exceptRecurrentTasks={[]}
        />
      );

      // Step 1 (client already set) and Step 2: click "Avançar"
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText(/Avançar/i));

      // Cancel Friday, July 24th, 2026 in the exclusions calendar
      const exclCalendar = container.querySelector('#exclusao-calendar-wrapper');
      expect(exclCalendar).toBeInTheDocument();
      const buttonJuly24Excl = Array.from(exclCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Excl).toBeInTheDocument();
      fireEvent.click(buttonJuly24Excl!);

      // Click "Avançar" to Step 4 (Confirmar)
      fireEvent.click(screen.getByText(/Avançar/i));

      // Check that Step 4 Container is rendered
      const step4Container = container.querySelector('#step-confirmar-container');
      expect(step4Container).toBeInTheDocument();

      // Find the preview calendar
      const previewCalendar = container.querySelector('#inline-calendar-preview');
      expect(previewCalendar).toBeInTheDocument();

      const previewButtons = Array.from(previewCalendar!.querySelectorAll('button'));

      // 1. July 17th: Scheduled/Active, no substitution, not cancelled
      const btnJuly17 = previewButtons.find(btn => btn.getAttribute('title')?.startsWith('17/7/2026'));
      expect(btnJuly17).toBeInTheDocument();
      expect(btnJuly17!.getAttribute('title')).toContain('Serviço Agendado');
      expect(btnJuly17).toHaveClass('bg-slate-800');
      expect(btnJuly17).not.toHaveClass('border-orange-500');

      // 2. July 24th: Cancelled exception
      const btnJuly24 = previewButtons.find(btn => btn.getAttribute('title')?.startsWith('24/7/2026'));
      expect(btnJuly24).toBeInTheDocument();
      expect(btnJuly24!.getAttribute('title')).toContain('Cancelamento Exceção');
      expect(btnJuly24).toHaveClass('text-rose-600');
      expect(btnJuly24).toHaveClass('line-through');

      // 3. July 31st: Substituted occurrence, shown as a normal scheduled day
      const btnJuly31 = previewButtons.find(btn => btn.getAttribute('title')?.startsWith('31/7/2026'));
      expect(btnJuly31).toBeInTheDocument();
      expect(btnJuly31!.getAttribute('title')).toContain('Serviço Agendado');
      expect(btnJuly31).toHaveClass('bg-slate-800');
      expect(btnJuly31).not.toHaveClass('border-orange-500');
      expect(btnJuly31).not.toHaveClass('line-through');
    });

    it('com exceções configuradas, permite alterar frequência, dias da semana e período no step 2', () => {
      const handleSave = jest.fn();
      const handleClose = jest.fn();

      const { container } = render(
        <RecurrentRulesModal
          isOpen={true}
          onClose={handleClose}
          onSave={handleSave}
          task={null}
          teams={mockTeams}
          clients={mockClients}
          defaultDate="2026-07-17" // Friday
          defaultTeamId="team-1"
          defaultHour={9.0}
          exceptRecurrentTasks={[]}
        />
      );

      // Step 1: Select client and click "Avançar"
      const clientSelect = container.querySelector('#client-select');
      fireEvent.change(clientSelect!, { target: { value: 'client-1' } });
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 2: Frequency is weekly by default. Click "Avançar" to Step 3
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 3: Configure an exclusion (cancel Friday July 24th)

      const exclCalendar = container.querySelector('#exclusao-calendar-wrapper');
      const buttonJuly24Excl = Array.from(exclCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Excl).toBeInTheDocument();
      fireEvent.click(buttonJuly24Excl!);

      // Go back to Step 2 ("Data e Recorrência")
      const step2Tab = screen.getByText('Data e Recorrência');
      fireEvent.click(step2Tab);

      // Try to change frequency to "quinzenal"
      const quinzenalBtn = container.querySelector('#frequency-btn-quinzenal');
      expect(quinzenalBtn).toBeInTheDocument();
      fireEvent.click(quinzenalBtn!);

      // Allowed: the frequency changes and no error shows
      expect(quinzenalBtn).toHaveClass('bg-slate-800');
      expect(screen.queryByText(/Não é possível alterar a frequência/)).not.toBeInTheDocument();

      // Back to weekly for the checks below
      const semanalBtn = container.querySelector('#frequency-btn-semanal');
      fireEvent.click(semanalBtn!);
      expect(semanalBtn).toHaveClass('bg-slate-800');

      // Try to change weekdays - should be ALLOWED because it is a weekly recurrence (recurrenceType === 'semanal')
      const mondayBtn = container.querySelector(`#weekday-btn-${Weekday.Monday}`);
      expect(mondayBtn).toBeInTheDocument();
      const originallySelected = mondayBtn?.classList.contains('bg-slate-800');
      fireEvent.click(mondayBtn!);
      expect(screen.queryByText(/Não é possível alterar os dias da semana da recorrência porque existem exceções/)).not.toBeInTheDocument();
      expect(mondayBtn?.classList.contains('bg-slate-800')).toBe(!originallySelected);

      // Move the start to Wednesday, July 22nd: allowed too
      fireEvent.click(screen.getByTitle('22/07/2026'));
      expect(screen.queryByText(/Não é possível alterar/)).not.toBeInTheDocument();
      expect(container.querySelector('#range-field-start')).toHaveTextContent('22/07/2026');
    });
  });
});


describe('RecurrentRulesModal - data de referência no título', () => {
  beforeEach(() => {
    (useApp as jest.Mock).mockReturnValue({ TODAY_DATE: '2026-07-17', isDateClosed: () => false });
  });

  const renderModal = (task: unknown, onSave: jest.Mock = jest.fn()) =>
    render(
      <RecurrentRulesModal
        isOpen={true}
        onClose={jest.fn()}
        onSave={onSave}
        task={task as never}
        teams={[{ id: 'team-1', name: 'Equipe Alfa', color: 'sky', slug: 'equipe-alfa' } as never]}
        clients={[{ id: 'client-1', name: 'Cliente Residencial' }]}
        defaultDate="2026-07-24"
        defaultTeamId="team-1"
        defaultHour={9.0}
        exceptRecurrentTasks={[]}
      />
    );

  it('ao editar, mostra ao lado do título o dia a partir do qual a regra é editada', () => {
    renderModal({
      id: 'task-recurrent-1', clientId: 'client-1', teamId: 'team-1', date: '2026-07-17', startHour: 9, duration: 2,
      isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Friday], employees: [],
    });
    const title = screen.getByText('Editar (Regra / Recorrência)');
    const chip = document.querySelector('#task-modal-reference-date')!;
    expect(title).toContainElement(chip as HTMLElement);
    expect(chip).toHaveTextContent('24/07/2026'); // the calendar's day, not the rule's start
  });

  describe('ao editar, período da recorrência', () => {
    const open = (d: Record<string, unknown> = {}) => {
      const onSave = jest.fn().mockReturnValue(true);
      renderModal({
        id: 'task-recurrent-1', clientId: 'client-1', teamId: 'team-1', date: '2026-07-03', startHour: 9, duration: 2,
        isRecurrent: true, recurrenceType: 'quinzenal', recurrenceWeekdays: [Weekday.Friday], employees: [], ...d,
      }, onSave);
      fireEvent.click(screen.getByText(/Avançar/i));
      return onSave;
    };
    const range = () => document.querySelector('#recurrence-range-calendar')!;
    const day = (d: string) => Array.from(range().querySelectorAll('button')).find((b) => b.title.startsWith(d))!;
    const save = () => {
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText('Salvar'));
    };

    it('começa na data de referência, sem fim', () => {
      const onSave = open();
      expect(document.querySelector('#range-field-start')).toHaveTextContent('24/07/2026');
      expect(document.querySelector('#range-field-end')).toHaveTextContent('Sem fim');
      expect(day('23/07/2026')).toBeDisabled(); // before the day the edit applies from
      save();
      // The service date, which sets the alternate weeks, is kept
      expect(onSave.mock.calls[0][0]).toEqual(expect.objectContaining({ date: '2026-07-03', startFrom: '2026-07-24', endAt: undefined }));
    });

    it('o primeiro clique escolhe o início e o segundo o fim, sem mudar os dias da semana', () => {
      const onSave = open();
      fireEvent.click(day('28/07/2026'));
      expect(day('27/07/2026')).toBeDisabled();
      fireEvent.click(day('31/07/2026'));
      expect(day('29/07/2026')).toHaveClass('bg-indigo-100');
      save();
      expect(onSave.mock.calls[0][0]).toEqual(
        expect.objectContaining({ date: '2026-07-28', startFrom: '2026-07-28', endAt: '2026-07-31', recurrenceWeekdays: [Weekday.Friday] })
      );
    });

    it('permite um só dia, mudar só o fim, e removê-lo', () => {
      const onSave = open({ endAt: '2026-08-28' });
      fireEvent.click(document.querySelector('#range-field-end')!);
      expect(range()).toHaveTextContent(/agosto 2026/i);
      fireEvent.click(document.querySelector('#btn-clear-range-end')!);
      expect(document.querySelector('#range-field-end')).toHaveTextContent('Sem fim');
      fireEvent.click(screen.getByTitle('Mês anterior'));
      fireEvent.click(day('24/07/2026'));
      save();
      expect(onSave.mock.calls[0][0]).toEqual(expect.objectContaining({ date: '2026-07-03', startFrom: '2026-07-24', endAt: '2026-07-24' }));
    });

    it('mostra as ocorrências e exceções, acompanhando a regra do formulário', () => {
      open({
        recurrenceType: 'semanal',
        exceptions: {
          exclusions: [{ id: 'e1', date: '2026-07-31' }],
          substitutions: [{ id: 's1', taskId: 't1', date: '2026-07-29' }, { id: 's2', taskId: 't2', date: '2026-07-10' }],
        },
      });
      expect(day('03/07/2026').title).toBe('03/07/2026 - Agendado'); // before the edit
      expect(day('10/07/2026').title).toBe('10/07/2026 - Agendado'); // substituted
      expect(day('24/07/2026').title).toBe('24/07/2026 - Início - Agendado');
      expect(day('29/07/2026').title).toBe('29/07/2026 - Adicional');
      expect(day('31/07/2026').title).toBe('31/07/2026 - Cancelado');
      expect(day('28/07/2026').title).toBe('28/07/2026');

      fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Tuesday}`)!);
      fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Wednesday}`)!);
      expect(day('28/07/2026').title).toBe('28/07/2026 - Agendado');
      expect(day('29/07/2026').title).toBe('29/07/2026 - Agendado'); // now an occurrence
      expect(day('21/07/2026').title).toBe('21/07/2026');
      fireEvent.click(document.querySelector('#range-field-end')!);
      fireEvent.click(day('28/07/2026'));
      expect(day('29/07/2026').title).toBe('29/07/2026 - Adicional'); // past the end
    });

    it('nos calendários, as ocorrências anteriores continuam agendadas e podem ser canceladas', () => {
      const onSave = open({ recurrenceType: 'semanal' });
      fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Tuesday}`)!);
      fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Friday}`)!);
      fireEvent.click(screen.getByText(/Avançar/i));
      const excl = (d: string) =>
        Array.from(document.querySelectorAll('#inline-calendar-exclusion button')).find((b) => b.getAttribute('title')?.startsWith(d))!;
      expect(excl('10/7/2026')).toHaveClass('bg-slate-800'); // a Friday, before the edit
      expect(excl('14/7/2026')).not.toHaveClass('bg-slate-800'); // no new Tuesday before it
      expect(excl('28/7/2026')).toHaveClass('bg-slate-800');
      fireEvent.click(excl('10/7/2026'));
      expect(excl('10/7/2026')).toHaveClass('line-through');
      fireEvent.click(screen.getByText(/Avançar/i));
      fireEvent.click(screen.getByText('Salvar'));
      expect(onSave.mock.calls[0][1]).toEqual(['2026-07-10']);
    });
  });

  it('o dia da semana da data do serviço pode ser desmarcado, e continua assim ao salvar', () => {
    const onSave = jest.fn().mockReturnValue(true);
    renderModal({
      id: 'task-recurrent-1', clientId: 'client-1', teamId: 'team-1', date: '2026-07-17', startHour: 9, duration: 2,
      isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Friday], employees: [],
    }, onSave);
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Tuesday}`)!);
    fireEvent.click(document.querySelector(`#weekday-btn-${Weekday.Friday}`)!);
    fireEvent.click(document.querySelector('#frequency-btn-quinzenal')!);
    expect(document.querySelector(`#weekday-btn-${Weekday.Friday}`)).not.toHaveClass('bg-slate-800');
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Salvar'));
    expect(onSave.mock.calls[0][0].recurrenceWeekdays).toEqual([Weekday.Tuesday]);
  });

  it('ao criar, escolhe o período no mesmo calendário, sem mudar os dias da semana', () => {
    (useApp as jest.Mock).mockReturnValue({ TODAY_DATE: '2026-07-17', isDateClosed: (d: string) => d < '2026-07-10' });
    const onSave = jest.fn().mockReturnValue(true);
    renderModal(null, onSave);
    fireEvent.change(document.querySelector('#client-select')!, { target: { value: 'client-1' } });
    fireEvent.click(screen.getByText(/Avançar/i));
    expect(document.querySelector('#range-field-start')).toHaveTextContent('24/07/2026');
    expect(document.querySelector('#range-field-end')).toHaveTextContent('Sem fim');

    expect(screen.getByTitle('09/07/2026')).toBeDisabled(); // closed
    fireEvent.click(screen.getByTitle('21/07/2026')); // before the clicked day, a Tuesday
    fireEvent.click(screen.getByTitle(/^31\/07\/2026/));
    expect(document.querySelector(`#weekday-btn-${Weekday.Tuesday}`)).not.toHaveClass('bg-slate-800');
    expect(document.querySelector(`#weekday-btn-${Weekday.Friday}`)).toHaveClass('bg-slate-800');

    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText(/Avançar/i));
    fireEvent.click(screen.getByText('Criar Regra'));
    expect(onSave.mock.calls[0][0]).toEqual(
      expect.objectContaining({ date: '2026-07-21', startFrom: '2026-07-21', endAt: '2026-07-31', recurrenceWeekdays: [Weekday.Friday] })
    );
  });

  it('ao criar, não mostra a data de referência', () => {
    renderModal(null);
    expect(screen.getByText('Criar (Regra / Recorrência)')).toBeInTheDocument();
    expect(document.querySelector('#task-modal-reference-date')).not.toBeInTheDocument();
  });
});
