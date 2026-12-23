import { act, renderHook } from '@testing-library/react';
import { formatCreatedAt, sortList, useListSort } from './SortableHeader';

const rows = [
  { id: 'a', name: 'bruno', createdAt: '2024-05-01T10:00:00-03:00' },
  { id: 'b', name: 'Álvaro', createdAt: '2021-01-19T09:46:47-03:00' },
  { id: 'c', name: 'Carla' }, // not saved yet
  { id: 'd', name: 'ana', createdAt: '2023-03-03T08:00:00-03:00' },
];
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).join('');

describe('sortList', () => {
  it('sorts by name ignoring case and accents', () => {
    expect(ids(sortList(rows, { by: 'name', order: 'asc' }))).toBe('bdac'); // Álvaro, ana, bruno, Carla
    expect(ids(sortList(rows, { by: 'name', order: 'desc' }))).toBe('cadb');
  });

  it('sorts by creation date, one not saved yet being the newest', () => {
    expect(ids(sortList(rows, { by: 'createdAt', order: 'asc' }))).toBe('bdac');
    expect(ids(sortList(rows, { by: 'createdAt', order: 'desc' }))).toBe('cadb');
  });

  it('does not change the list it is given', () => {
    sortList(rows, { by: 'name', order: 'asc' });
    expect(ids(rows)).toBe('abcd');
  });
});

describe('useListSort', () => {
  it('a new column starts A→Z or newest first; the same column again reverses it', () => {
    const { result } = renderHook(() => useListSort({ by: 'createdAt', order: 'asc' }));
    act(() => result.current.toggle('name'));
    expect(result.current.sort).toEqual({ by: 'name', order: 'asc' });
    act(() => result.current.toggle('name'));
    expect(result.current.sort).toEqual({ by: 'name', order: 'desc' });
    act(() => result.current.toggle('createdAt'));
    expect(result.current.sort).toEqual({ by: 'createdAt', order: 'desc' });
  });

  it('knows the page of a record created now only when sorted by date', () => {
    const { result } = renderHook(() => useListSort({ by: 'createdAt', order: 'desc' }));
    expect(result.current.newRecordPage()).toBe(1);
    act(() => result.current.toggle('createdAt'));
    expect(result.current.newRecordPage()).toBe(Infinity);
    act(() => result.current.toggle('name'));
    expect(result.current.newRecordPage()).toBeUndefined();
  });
});

it('formatCreatedAt shows the day in Brazil, or a dash', () => {
  expect(formatCreatedAt('2020-12-30T23:30:00-03:00')).toBe('30/12/2020');
  expect(formatCreatedAt(undefined)).toBe('—');
});
