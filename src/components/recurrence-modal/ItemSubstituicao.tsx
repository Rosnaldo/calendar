import React from 'react';
import DatePicker from '../DatePicker';
import { SubstitutionRule } from '../../types';
import { X } from 'lucide-react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';

interface ItemSubstituicaoProps {
  sub: SubstitutionRule;
  onNewDateChange: (updatedNewDate: string) => void;
  onRemove: () => void;
}

const ItemSubstituicao: React.FC<ItemSubstituicaoProps> = ({
  sub,
  onNewDateChange,
  onRemove,
}) => {
  const { readOnly = false } = useRecurrenceModal();
  const { isSubstitutionDateSelectable } = useRecurrence();
  const origParts = sub.originalDate.split('-');
  const origFormatted = origParts.length === 3 ? `${origParts[2]}/${origParts[1]}/${origParts[0]}` : sub.originalDate;

  const newParts = sub.newDate.split('-');
  const newFormatted = newParts.length === 3 ? `${newParts[2]}/${newParts[1]}/${newParts[0]}` : sub.newDate;

  return (
    <div
      id={`substitution-item-${sub.id}`}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 font-sans"
    >
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
          {origFormatted}
        </span>
        <span className="text-slate-400 font-bold">➔</span>
      </div>

      <div className="flex items-center gap-2 w-full sm:justify-end">
        {readOnly ? (
          <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {newFormatted}
          </span>
        ) : (
          <DatePicker
            value={sub.newDate}
            onChange={onNewDateChange}
            isDateSelectable={(dateStr) => isSubstitutionDateSelectable(dateStr, sub.originalDate)}
            className="w-full sm:w-auto text-left"
            disableMonthYearSelector={true}
            initialViewDate={sub.originalDate}
          />
        )}
        {!readOnly && (
          <button
            id={`remove-sub-${sub.id}`}
            type="button"
            onClick={onRemove}
            className="p-1 text-rose-500 hover:text-rose-700 font-bold focus:outline-none cursor-pointer shrink-0"
            title="Remover substituição"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
};

export default ItemSubstituicao;
