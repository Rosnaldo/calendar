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

    // Step 3: Toggle the Exclusions accordion to open the calendar
    const toggleExclusaoBtn = container.querySelector('#btn-toggle-exclusao');
    expect(toggleExclusaoBtn).toBeInTheDocument();
    fireEvent.click(toggleExclusaoBtn!);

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

    // Verify that the cancellation badge for '24/07/2026' is rendered
    const badge = container.querySelector('#ex-badge-2026-07-24');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent('24/07/2026');
  });

  it('no step 3, os dias de semana selecionados sao renderizados como agendados e permite substitui-los clicando e removendo', () => {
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

    // Step 3: Toggle the Substitution accordion to open the calendar
    const toggleSubstituicaoBtn = container.querySelector('#btn-toggle-substituicao');
    expect(toggleSubstituicaoBtn).toBeInTheDocument();
    fireEvent.click(toggleSubstituicaoBtn!);

    // Check that the substitution calendar is rendered
    const substitutionCalendar = container.querySelector('#inline-calendar-substitution');
    expect(substitutionCalendar).toBeInTheDocument();

    // July 10th, 2026 is a Friday but it is BEFORE the task start date (July 17th).
    // So it is outside recurrence / past, should not be active/scheduled.
    const buttonJuly10 = screen.getAllByRole('button').find(btn => 
      btn.getAttribute('title')?.startsWith('10/7/2026')
    );
    expect(buttonJuly10).toBeInTheDocument();
    expect(buttonJuly10).not.toHaveClass('bg-slate-800');

    // July 17th, 2026 (Start date) and July 24th, 2026 (Next Friday) are scheduled.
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

    // Now let's select July 24th for substitution by clicking on it
    fireEvent.click(buttonJuly24!);

    // Verify its styling changes to the substitution original state (bg-orange-50 / text-orange-600)
    expect(buttonJuly24).toHaveClass('bg-orange-50');
    expect(buttonJuly24).toHaveClass('text-orange-600');
    expect(buttonJuly24).toHaveClass('line-through');

    // Verify that the substitution item container is rendered
    const subItem = container.querySelector('[id^="substitution-item-"]');
    expect(subItem).toBeInTheDocument();
    expect(subItem).toHaveTextContent('24/07/2026');

    // Verify we can remove the substitution by clicking the "x" button
    const removeBtn = subItem?.querySelector('button[title="Remover substituição"]');
    expect(removeBtn).toBeInTheDocument();
    fireEvent.click(removeBtn!);

    // Verify the substitution item has been removed
    expect(container.querySelector('[id^="substitution-item-"]')).not.toBeInTheDocument();
    // And calendar button goes back to scheduled styling (bg-slate-800)
    expect(buttonJuly24).toHaveClass('bg-slate-800');
  });

  describe('ItemSubstituicao - Seleção de data de substituição por frequência', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-07-17T12:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('se semanal, deve mostrar os dias daquela semana com excecao do dia substituido, dias cancelados e passados', () => {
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

      // Step 2: Weekly is selected by default. Select Monday (Segunda-feira) as well so we can cancel a scheduled day in the same week
      const segBtn = screen.getByTitle('Segunda-feira');
      expect(segBtn).toBeInTheDocument();
      fireEvent.click(segBtn);

      // Click "Avançar" to Step 3
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 3: Open both Accordions (Exclusions to add cancellation, and Substitutions)
      const toggleExclusaoBtn = container.querySelector('#btn-toggle-exclusao');
      fireEvent.click(toggleExclusaoBtn!);
      const toggleSubstituicaoBtn = container.querySelector('#btn-toggle-substituicao');
      fireEvent.click(toggleSubstituicaoBtn!);

      // Cancel Monday, July 20th, 2026 by clicking on it in the exclusions calendar
      const exclCalendar = container.querySelector('#exclusao-calendar-wrapper');
      expect(exclCalendar).toBeInTheDocument();
      const buttonJuly20 = Array.from(exclCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('20/7/2026')
      );
      expect(buttonJuly20).toBeInTheDocument();
      fireEvent.click(buttonJuly20!);

      // Click Friday, July 24th, 2026 in the substitutions calendar to replace it
      const subCalendar = container.querySelector('#substituicao-calendar-wrapper');
      expect(subCalendar).toBeInTheDocument();
      const buttonJuly24 = Array.from(subCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24).toBeInTheDocument();
      fireEvent.click(buttonJuly24!);

      // Now click the DatePicker button inside the ItemSubstituicao to open the newDate selector
      const subItem = container.querySelector('[id^="substitution-item-"]');
      expect(subItem).toBeInTheDocument();
      const datePickerBtn = subItem?.querySelector('button');
      expect(datePickerBtn).toBeInTheDocument();
      fireEvent.click(datePickerBtn!);

      // Helper to find button inside the DatePicker portal
      const findButtonInDatePicker = (dayText: string) => {
        const portal = document.querySelector('.z-\\[9999\\]');
        if (!portal) return null;
        const buttons = Array.from(portal.querySelectorAll('button'));
        return buttons.find(btn => (btn.querySelector('span')?.textContent?.trim() === dayText || btn.textContent?.replace('hoje', '').trim() === dayText) && !btn.disabled);
      };

      const findDisabledButtonInDatePicker = (dayText: string) => {
        const portal = document.querySelector('.z-\\[9999\\]');
        if (!portal) return null;
        const buttons = Array.from(portal.querySelectorAll('button'));
        return buttons.find(btn => (btn.querySelector('span')?.textContent?.trim() === dayText || btn.textContent?.replace('hoje', '').trim() === dayText) && btn.disabled);
      };

      // In weekly mode, for original date 24/07/2026 (Friday of week 19-25 July):
      // July 22nd (Wed, in week, not cancelled, not original) should be ENABLED
      const btnWed = findButtonInDatePicker('22');
      expect(btnWed).toBeInTheDocument();

      // July 24th (Fri, original date) should be ENABLED (same-day substitutions are allowed)
      const btnOriginal = findButtonInDatePicker('24');
      expect(btnOriginal).toBeInTheDocument();

      // July 20th (Mon, cancelled) should be DISABLED
      const btnCancelled = findDisabledButtonInDatePicker('20');
      expect(btnCancelled).toBeInTheDocument();

      // July 17th (Fri, previous week) should be DISABLED
      const btnPrevWeek = findDisabledButtonInDatePicker('17');
      expect(btnPrevWeek).toBeInTheDocument();
    });

    it('se quinzenal, deve permitir dias apenas daquela quinzena do mesmo mes com excecao do dia substituido e passados', () => {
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

      // Step 2: Set frequency to "quinzenal"
      const frequencyBtnQuinzenal = container.querySelector('#frequency-btn-quinzenal');
      expect(frequencyBtnQuinzenal).toBeInTheDocument();
      fireEvent.click(frequencyBtnQuinzenal!);

      // Click "Avançar" to Step 3
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 3: Open substitutions
      const toggleSubstituicaoBtn = container.querySelector('#btn-toggle-substituicao');
      fireEvent.click(toggleSubstituicaoBtn!);

      // Click Friday, July 31st, 2026 to replace it (since July 31st is the scheduled day for quinzenal)
      const subCalendar = container.querySelector('#substituicao-calendar-wrapper');
      expect(subCalendar).toBeInTheDocument();
      const buttonJuly31 = Array.from(subCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('31/7/2026')
      );
      expect(buttonJuly31).toBeInTheDocument();
      fireEvent.click(buttonJuly31!);

      // Click the DatePicker button inside the ItemSubstituicao
      const subItem = container.querySelector('[id^="substitution-item-"]');
      expect(subItem).toBeInTheDocument();
      const datePickerBtn = subItem?.querySelector('button');
      fireEvent.click(datePickerBtn!);

      const findButtonInDatePicker = (dayText: string) => {
        const portal = document.querySelector('.z-\\[9999\\]');
        if (!portal) return null;
        const buttons = Array.from(portal.querySelectorAll('button'));
        return buttons.find(btn => (btn.querySelector('span')?.textContent?.trim() === dayText || btn.textContent?.replace('hoje', '').trim() === dayText) && !btn.disabled);
      };

      const findDisabledButtonInDatePicker = (dayText: string) => {
        const portal = document.querySelector('.z-\\[9999\\]');
        if (!portal) return null;
        const buttons = Array.from(portal.querySelectorAll('button'));
        return buttons.find(btn => (btn.querySelector('span')?.textContent?.trim() === dayText || btn.textContent?.replace('hoje', '').trim() === dayText) && btn.disabled);
      };

      // In biweekly mode, original date is 31/07/2026 (second quinzena of July, i.e., 16 to 31 July):
      // July 28th (second quinzena) should be ENABLED
      const btn28 = findButtonInDatePicker('28');
      expect(btn28).toBeInTheDocument();

      // July 31st (original) should be ENABLED (same-day substitutions are allowed)
      const btnOriginal = findButtonInDatePicker('31');
      expect(btnOriginal).toBeInTheDocument();

      // July 15th (first quinzena) should be DISABLED
      const btnFirstQuinzena = findDisabledButtonInDatePicker('15');
      expect(btnFirstQuinzena).toBeInTheDocument();
    });

    it('no step 4 calendario teste um caso de semanal com data cancelada e data substituida', () => {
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

      // Step 2: Frequency is "semanal" by default. Click "Avançar"
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 3: Open both Accordions
      const toggleExclusaoBtn = container.querySelector('#btn-toggle-exclusao');
      fireEvent.click(toggleExclusaoBtn!);
      const toggleSubstituicaoBtn = container.querySelector('#btn-toggle-substituicao');
      fireEvent.click(toggleSubstituicaoBtn!);

      // Cancel Friday, July 24th, 2026 in the exclusions calendar
      const exclCalendar = container.querySelector('#exclusao-calendar-wrapper');
      expect(exclCalendar).toBeInTheDocument();
      const buttonJuly24Excl = Array.from(exclCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Excl).toBeInTheDocument();
      fireEvent.click(buttonJuly24Excl!);

      // Click Friday, July 31st, 2026 in the substitutions calendar to replace it
      const subCalendar = container.querySelector('#substituicao-calendar-wrapper');
      expect(subCalendar).toBeInTheDocument();
      const buttonJuly31Sub = Array.from(subCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('31/7/2026')
      );
      expect(buttonJuly31Sub).toBeInTheDocument();
      fireEvent.click(buttonJuly31Sub!);

      // Click the DatePicker button inside the ItemSubstituicao to open newDate picker
      const subItem = container.querySelector('[id^="substitution-item-"]');
      expect(subItem).toBeInTheDocument();
      const datePickerBtn = subItem?.querySelector('button');
      expect(datePickerBtn).toBeInTheDocument();
      fireEvent.click(datePickerBtn!);

      // Select Wednesday, July 29th, 2026 (day '29' in the portal)
      const portal = document.querySelector('.z-\\[9999\\]');
      expect(portal).toBeInTheDocument();
      const btn29 = Array.from(portal!.querySelectorAll('button')).find(btn => btn.textContent?.trim() === '29');
      expect(btn29).toBeInTheDocument();
      fireEvent.click(btn29!);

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

      // 3. July 31st: Replaced original date (Substituted)
      const btnJuly31 = previewButtons.find(btn => btn.getAttribute('title')?.startsWith('31/7/2026'));
      expect(btnJuly31).toBeInTheDocument();
      expect(btnJuly31!.getAttribute('title')).toContain('Data Substituída (Cancelada)');
      expect(btnJuly31).toHaveClass('text-orange-600');
      expect(btnJuly31).toHaveClass('line-through');

      // 4. July 29th: New substitute date
      const btnJuly29 = previewButtons.find(btn => btn.getAttribute('title')?.startsWith('29/7/2026'));
      expect(btnJuly29).toBeInTheDocument();
      expect(btnJuly29!.getAttribute('title')).toContain('Nova Data Substituta');
      expect(btnJuly29).toHaveClass('bg-slate-800');
      expect(btnJuly29).toHaveClass('border-orange-500');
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
      const toggleExclusaoBtn = container.querySelector('#btn-toggle-exclusao');
      fireEvent.click(toggleExclusaoBtn!);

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

    it('quando originalDate e newDate forem iguais na substituicao, deve apenas renderizar o dia marcado normalmente nos calendarios', () => {
      const handleSave = jest.fn();
      const handleClose = jest.fn();

      const mockRecurrentTaskWithSameDaySub = {
        id: 'task-recurrent-1',
        clientId: 'client-1',
        teamId: 'team-1',
        date: '2026-07-17',
        startHour: 9.0,
        duration: 2.0,
        clientNotes: 'Limpeza semanal',
        isRecurrent: true as const,
        recurrenceType: 'semanal' as const,
        recurrenceWeekdays: [Weekday.Friday],
        employees: [],
        exceptions: {
          exclusions: [],
          substitutions: [
            {
              id: 'sub-1',
              taskId: 'substitution-task-recurrent-1-2026-07-24-abcde',
              originalDate: '2026-07-24',
              newDate: '2026-07-24'
            }
          ]
        }
      };

      const { container } = render(
        <RecurrentRulesModal
          isOpen={true}
          onClose={handleClose}
          onSave={handleSave}
          task={mockRecurrentTaskWithSameDaySub}
          teams={mockTeams}
          clients={mockClients}
          defaultDate="2026-07-17"
          defaultTeamId="team-1"
          defaultHour={9.0}
          exceptRecurrentTasks={[]}
        />
      );

      // We start on Step 1. Click "Avançar"
      fireEvent.click(screen.getByText(/Avançar/i));

      // We are on Step 2. Click "Avançar"
      fireEvent.click(screen.getByText(/Avançar/i));

      // Step 3: Open exclusion calendar
      const toggleExclusaoBtn = container.querySelector('#btn-toggle-exclusao');
      fireEvent.click(toggleExclusaoBtn!);

      const exclCalendar = container.querySelector('#inline-calendar-exclusion');
      expect(exclCalendar).toBeInTheDocument();

      // July 24th in exclusion calendar should be rendered normally (bg-slate-800) because originalDate === newDate, but with orange border
      const buttonJuly24Excl = Array.from(exclCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Excl).toBeInTheDocument();
      expect(buttonJuly24Excl).toHaveClass('bg-slate-800');
      expect(buttonJuly24Excl).toHaveClass('border-orange-500');
      expect(buttonJuly24Excl).not.toHaveClass('line-through');

      // Now open substitution calendar
      const toggleSubstituicaoBtn = container.querySelector('#btn-toggle-substituicao');
      fireEvent.click(toggleSubstituicaoBtn!);

      const subCalendar = container.querySelector('#inline-calendar-substitution');
      expect(subCalendar).toBeInTheDocument();

      // July 24th in substitution calendar should also be rendered normally (bg-slate-800) because originalDate === newDate, but with orange border
      const buttonJuly24Sub = Array.from(subCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Sub).toBeInTheDocument();
      expect(buttonJuly24Sub).toHaveClass('bg-slate-800');
      expect(buttonJuly24Sub).toHaveClass('border-orange-500');
      expect(buttonJuly24Sub).not.toHaveClass('line-through');

      // Now click "Avançar" again to go to Step 4 (Confirmar)
      fireEvent.click(screen.getByText(/Avançar/i));

      // Assert that the same-day substitution is formatted as "(Modificado)" in the summary text
      expect(screen.getByText(/24\/07\/2026 \(Modificado\)/)).toBeInTheDocument();

      // Assert that July 24th in the preview calendar is rendered normally (bg-slate-800) with orange border
      const previewCalendar = container.querySelector('#inline-calendar-preview');
      expect(previewCalendar).toBeInTheDocument();

      const buttonJuly24Preview = Array.from(previewCalendar!.querySelectorAll('button')).find(btn => 
        btn.getAttribute('title')?.startsWith('24/7/2026')
      );
      expect(buttonJuly24Preview).toBeInTheDocument();
      expect(buttonJuly24Preview).toHaveClass('bg-slate-800');
      expect(buttonJuly24Preview).toHaveClass('border-orange-500');
      expect(buttonJuly24Preview).not.toHaveClass('line-through');
    });
  });
});

