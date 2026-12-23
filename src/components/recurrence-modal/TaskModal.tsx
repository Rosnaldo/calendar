import React from 'react';
import { X, Trash2, Save, AlertCircle, ChevronLeft, ChevronRight, Repeat, CalendarDays } from 'lucide-react';
import { useRecurrenceModal, RecurrenceModalProvider, RecurrentRulesModalProps } from '../../context/RecurrenceModalContext';
import { useRecurrence, RecurrenceProvider } from '../../context/RecurrenceContext';
import StepOpcoesFixas from './StepOpcoesFixas';
import StepDataRecorrencia from './StepDataRecorrencia';
import StepExcecoes from './StepExcecoes';
import StepConfirmar from './StepConfirmar';
import { useDragScroll } from '../../hooks/useDragScroll';
import { formatFriendlyDate } from '../../utils';

function RecurrentRulesModalContent() {
  const {
    onClose,
    onDelete,
    task,
    defaultDate,
    currentStep,
    setCurrentStep,
    errorMsg,
    setErrorMsg,
    isConfirmingDelete,
    setIsConfirmingDelete,
    readOnly,
  } = useRecurrenceModal();
  const {
    clientId,
    isRecurrent,
    recurrenceWeekdays,
    handleNextStep,
    handleSubmit,
  } = useRecurrence();

  // Drag to scroll (mouse and touch) for the body on the Confirmar step
  const isConfirmStep = currentStep === (isRecurrent ? 4 : 3);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const { isDragging: isDraggingBody, handlers: bodyDragHandlers } = useDragScroll(bodyRef);

  // Drag to scroll for stepper
  const stepperRef = React.useRef<HTMLDivElement>(null);
  const isDraggingRef = React.useRef(false);
  const startXRef = React.useRef(0);
  const scrollLeftRef = React.useRef(0);
  const dragThresholdRef = React.useRef(false);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stepperRef.current) return;
    isDraggingRef.current = true;
    dragThresholdRef.current = false;
    startXRef.current = e.pageX - stepperRef.current.offsetLeft;
    scrollLeftRef.current = stepperRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !stepperRef.current) return;
    const x = e.pageX - stepperRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.5; // multiplier
    if (Math.abs(walk) > 5) {
      dragThresholdRef.current = true;
    }
    stepperRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
    setTimeout(() => {
      dragThresholdRef.current = false;
    }, 50);
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] overflow-hidden border-2 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all duration-300 ${
          isRecurrent ? 'border-indigo-500/30' : 'border-blue-500/30'
        }`}
      >
        
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between transition-colors duration-300 ${
          isRecurrent 
            ? 'bg-indigo-50/60 border-indigo-100' 
            : 'bg-blue-50/60 border-blue-100'
        }`}>
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight flex items-center gap-2 flex-wrap">
                {task ? 'Editar (Regra / Recorrência)' : 'Criar (Regra / Recorrência)'}
                {/* The day the edit was opened from */}
                {task && defaultDate && (
                  <span
                    id="task-modal-reference-date"
                    title={`Data de referência: ${formatFriendlyDate(defaultDate)}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[11px] font-semibold text-indigo-700"
                  >
                    <CalendarDays size={11} />
                    {defaultDate.split('-').reverse().join('/')}
                  </span>
                )}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div
          id="task-modal-body"
          ref={bodyRef}
          {...(isConfirmStep ? bodyDragHandlers : {})}
          className={`p-6 flex-1 overflow-y-auto no-scrollbar space-y-4 ${
            isConfirmStep ? `touch-none select-none ${isDraggingBody ? 'cursor-grabbing' : 'cursor-grab'}` : ''
          }`}
        >
          
          {/* Step Indicator */}
          <div 
            ref={stepperRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            className="overflow-x-auto no-scrollbar pb-1 border-b border-slate-100 mb-2 cursor-grab active:cursor-grabbing select-none"
          >
            <div className="flex items-center justify-between min-w-[580px] py-2 px-1">
              <button
                type="button"
                onClick={() => {
                  if (dragThresholdRef.current) return;
                  if (clientId !== 'none') {
                    setCurrentStep(1);
                    setErrorMsg(null);
                  }
                }}
                disabled={clientId === 'none'}
                className="flex items-center gap-2 group cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-sans transition-all ${
                  currentStep === 1 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'bg-blue-100 text-blue-800'
                }`}>
                  1
                </div>
                <span className={`text-xs font-bold font-sans transition-colors ${
                  currentStep === 1 ? 'text-slate-900 font-extrabold' : 'text-slate-500 group-hover:text-slate-800'
                }`}>
                  Opções Fixas
                </span>
              </button>
              
              <div className="flex-1 min-w-[12px] h-0.5 bg-slate-100 mx-3 shrink-0" />
              
              <button
                type="button"
                onClick={() => {
                  if (dragThresholdRef.current) return;
                  if (clientId !== 'none') {
                    setCurrentStep(2);
                    setErrorMsg(null);
                  }
                }}
                disabled={clientId === 'none'}
                className="flex items-center gap-2 group cursor-pointer shrink-0"
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-sans transition-all ${
                  currentStep === 2 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : currentStep > 2
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                }`}>
                  2
                </div>
                <span className={`text-xs font-bold font-sans transition-colors ${
                  currentStep === 2 
                    ? 'text-slate-900 font-extrabold' 
                    : currentStep > 2 
                      ? 'text-slate-500 group-hover:text-slate-800' 
                      : 'text-slate-400 group-hover:text-slate-700'
                }`}>
                  Data e Recorrência
                </span>
              </button>

              <div className="flex-1 min-w-[12px] h-0.5 bg-slate-100 mx-3 shrink-0" />

              <button
                type="button"
                onClick={() => {
                  if (dragThresholdRef.current) return;
                  if (clientId !== 'none') {
                    if (isRecurrent) {
                      if (recurrenceWeekdays.length === 0) {
                        setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência.');
                        return;
                      }
                      setCurrentStep(3);
                    } else {
                      setCurrentStep(3);
                    }
                    setErrorMsg(null);
                  }
                }}
                disabled={clientId === 'none'}
                className="flex items-center gap-2 group cursor-pointer shrink-0"
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-sans transition-all ${
                  currentStep === 3
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : currentStep > 3
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                }`}>
                  3
                </div>
                <span className={`text-xs font-bold font-sans transition-colors ${
                  currentStep === 3 
                    ? 'text-slate-900 font-extrabold' 
                    : currentStep > 3 
                      ? 'text-slate-500 group-hover:text-slate-800' 
                      : 'text-slate-400 group-hover:text-slate-700'
                }`}>
                  {isRecurrent ? 'Exceções' : 'Confirmar'}
                </span>
              </button>

              {isRecurrent && (
                <>
                  <div className="flex-1 min-w-[12px] h-0.5 bg-slate-100 mx-3 shrink-0 animate-in fade-in duration-200" />
                  
                  <button
                    type="button"
                    onClick={() => {
                      if (dragThresholdRef.current) return;
                      if (clientId !== 'none') {
                        if (recurrenceWeekdays.length === 0) {
                          setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência.');
                          return;
                        }
                        setCurrentStep(4);
                        setErrorMsg(null);
                      }
                    }}
                    disabled={clientId === 'none'}
                    className="flex items-center gap-2 group cursor-pointer shrink-0 animate-in fade-in duration-200"
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-sans transition-all ${
                      currentStep === 4 
                        ? 'bg-slate-900 text-white shadow-xs' 
                        : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                    }`}>
                      4
                    </div>
                    <span className={`text-xs font-bold font-sans transition-colors ${
                      currentStep === 4 ? 'text-slate-900 font-extrabold' : 'text-slate-450 group-hover:text-slate-700'
                    }`}>
                      Confirmar
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-800 text-sm flex items-start gap-2.5">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {readOnly && (
            <div className="p-3 bg-blue-50 border border-blue-150 rounded-xl text-blue-900 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-blue-600" />
              <div>
                <p className="font-bold font-sans">Modo de Consulta (Histórico)</p>
                <p className="opacity-90 mt-0.5 font-sans font-medium">Esta escala está consolidada no histórico de forma permanente para visualização.</p>
              </div>
            </div>
          )}

          {currentStep === 1 && (
            <StepOpcoesFixas />
          )}

          {currentStep === 2 && (
            <StepDataRecorrencia />
          )}

          {currentStep === 3 && isRecurrent && (
            <StepExcecoes />
          )}

          {isConfirmStep && (
            <StepConfirmar />
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div>
            {!readOnly && task && onDelete && (
              isConfirmingDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-600 font-semibold animate-pulse">Tem certeza?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(task.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-sans text-xs transition font-semibold cursor-pointer shadow-sm"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(false)}
                    className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-sans text-xs transition font-medium cursor-pointer"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(true)}
                  className="px-3 py-1.5 hover:bg-rose-50 border border-slate-200 rounded-lg text-slate-500 hover:text-rose-600 font-sans text-xs flex items-center gap-1.5 transition font-semibold cursor-pointer"
                >
                  <Trash2 size={14} /> Excluir
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Left Button (Cancelar or Voltar) */}
            {currentStep === 1 ? (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-slate-600 hover:bg-slate-250 border border-slate-200 rounded-lg text-xs transition font-semibold font-sans cursor-pointer"
              >
                Cancelar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCurrentStep((prev) => (prev - 1) as any);
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 text-slate-600 hover:bg-slate-250 border border-slate-200 rounded-lg text-xs flex items-center gap-1 transition font-semibold font-sans cursor-pointer"
              >
                <ChevronLeft size={14} /> Voltar
              </button>
            )}

            {/* Right Button (Avançar, Salvar or Fechar Consulta) */}
            {currentStep < (isRecurrent ? 4 : 3) ? (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1) {
                    handleNextStep();
                  } else if (currentStep === 2) {
                    // Validations for Step 2 going to Step 3
                    if (isRecurrent && recurrenceWeekdays.length === 0) {
                      setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência.');
                      return;
                    }
                    setErrorMsg(null);
                    setCurrentStep(3);
                  } else if (currentStep === 3) {
                    if (isRecurrent) {
                      setCurrentStep(4);
                    }
                  }
                }}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white border border-slate-900 rounded-lg text-xs flex items-center gap-1.5 transition font-semibold font-sans cursor-pointer shadow-sm"
              >
                Avançar <ChevronRight size={14} />
              </button>
            ) : readOnly ? (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-white border border-slate-950 rounded-lg text-xs font-semibold transition font-sans cursor-pointer shadow-sm"
              >
                Fechar Consulta
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit()}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white border border-slate-900 rounded-lg text-xs flex items-center gap-1.5 transition font-semibold font-sans cursor-pointer shadow-sm"
              >
                {task ? <Save size={14} /> : <Repeat size={14} />} {task ? 'Salvar' : 'Criar Regra'}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default function RecurrentRulesModal(props: RecurrentRulesModalProps) {
  if (!props.isOpen) return null;
  return (
    <RecurrenceModalProvider {...props}>
      <RecurrenceProvider>
        <RecurrentRulesModalContent />
      </RecurrenceProvider>
    </RecurrenceModalProvider>
  );
}
