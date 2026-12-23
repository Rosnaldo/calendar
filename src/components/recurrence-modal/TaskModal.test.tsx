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

  describe('Substituições de ocorrências da recorrência', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-07-17T12:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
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

    it('bloqueia alteração de data e frequência no step 2 se houver exceções configuradas', () => {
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

      // Verify it's blocked: error message should show, and frequency is still weekly (semanal)
      expect(screen.getByText(/Não é possível alterar a frequência porque existem exceções/)).toBeInTheDocument();
      const semanalBtn = container.querySelector('#frequency-btn-semanal');
      expect(semanalBtn).toHaveClass('bg-slate-800');

      // Try to change weekdays - should be ALLOWED because it is a weekly recurrence (recurrenceType === 'semanal')
      const mondayBtn = container.querySelector(`#weekday-btn-${Weekday.Monday}`);
      expect(mondayBtn).toBeInTheDocument();
      const originallySelected = mondayBtn?.classList.contains('bg-slate-800');
      fireEvent.click(mondayBtn!);
      expect(screen.queryByText(/Não é possível alterar os dias da semana da recorrência porque existem exceções/)).not.toBeInTheDocument();
      expect(mondayBtn?.classList.contains('bg-slate-800')).toBe(!originallySelected);

      // Try to change service date
      const serviceDateField = container.querySelector('#service-date-field');
      const datePickerBtn = serviceDateField?.querySelector('button');
      expect(datePickerBtn).toBeInTheDocument();
      fireEvent.click(datePickerBtn!);

      // Select Wednesday, July 22nd, 2026 (day '22' in the portal)
      const portal = document.querySelector('.z-\\[9999\\]');
      expect(portal).toBeInTheDocument();
      const btn22 = Array.from(portal!.querySelectorAll('button')).find(btn => btn.textContent?.trim() === '22');
      expect(btn22).toBeInTheDocument();
      fireEvent.click(btn22!);

      // Verify it is blocked and shows error message
      expect(screen.getByText(/Não é possível alterar a data do serviço porque existem exceções/)).toBeInTheDocument();
    });
  });
});

