import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export type SortBy = 'name' | 'createdAt';
export type SortOrder = 'asc' | 'desc';
export interface ListSort {
  by: SortBy;
  order: SortOrder;
}

/** Order a column starts in when chosen: names A→Z, newest first. */
const firstOrder: Record<SortBy, SortOrder> = { name: 'asc', createdAt: 'desc' };

/** Not saved yet (no createdAt): the newest of all. */
const createdTime = (createdAt?: string) => (createdAt ? Date.parse(createdAt) : Number.POSITIVE_INFINITY);

/** `items` sorted alphabetically by name (ignoring case and accents) or by creation date. */
export function sortList<T extends { id: string; name: string; createdAt?: string }>(items: T[], sort: ListSort): T[] {
  const sign = sort.order === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const byKey =
      sort.by === 'name'
        ? a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
        : createdTime(a.createdAt) - createdTime(b.createdAt);
    return sign * (byKey || a.id.localeCompare(b.id));
  });
}

/**
 * The sort of a list: clicking a column's icon sorts by it, and clicking it again
 * reverses the order.
 */
export function useListSort(initial: ListSort) {
  const [sort, setSort] = React.useState(initial);
  const toggle = (by: SortBy) =>
    setSort((s) => (s.by === by ? { by, order: s.order === 'asc' ? 'desc' : 'asc' } : { by, order: firstOrder[by] }));
  /** Page a record created now is on: not saved yet, it is the newest. */
  const newRecordPage = (): number | undefined =>
    sort.by === 'createdAt' ? (sort.order === 'desc' ? 1 : Infinity) : undefined;
  return { sort, toggle, newRecordPage };
}

const labels: Record<SortBy, Record<SortOrder, string>> = {
  name: { asc: 'Ordenado de A a Z', desc: 'Ordenado de Z a A' },
  createdAt: { asc: 'Mais antigos primeiro', desc: 'Mais recentes primeiro' },
};
const chooseLabel: Record<SortBy, string> = { name: 'Ordenar por nome', createdAt: 'Ordenar por data de cadastro' };

/** Column title with the icon that sorts the list by this column. */
export function SortableHeader({
  by,
  sort,
  onToggle,
  children,
  className = '',
}: {
  by: SortBy;
  sort: ListSort;
  onToggle: (by: SortBy) => void;
  children: React.ReactNode;
  className?: string;
}) {
  const active = sort.by === by;
  const Icon = !active ? ArrowUpDown : sort.order === 'asc' ? ArrowUp : ArrowDown;
  const title = active ? `${labels[by][sort.order]} (clique para inverter)` : chooseLabel[by];
  return (
    <th className={`py-3.5 px-4 font-semibold font-sans ${className}`} aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <span className="inline-flex items-center gap-1.5">
        {children}
        <button
          type="button"
          onClick={() => onToggle(by)}
          title={title}
          aria-label={title}
          className={`p-0.5 rounded transition cursor-pointer ${active ? 'text-slate-900 bg-slate-200/70' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'}`}
        >
          <Icon size={12} />
        </button>
      </span>
    </th>
  );
}

/** dd/mm/aaaa, or a dash before the server has saved it. */
export function formatCreatedAt(createdAt?: string): string {
  if (!createdAt) return '—';
  const d = new Date(createdAt);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}
