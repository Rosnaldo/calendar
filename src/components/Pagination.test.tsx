import { act, renderHook } from '@testing-library/react';
import { pageNumbers, usePagination } from './Pagination';

const items = Array.from({ length: 45 }, (_, i) => i);

describe('usePagination', () => {
  it('splits the list in pages', () => {
    const { result } = renderHook(() => usePagination(items, 20));
    expect(result.current.totalPages).toBe(3);
    expect(result.current.pageItems).toEqual(items.slice(0, 20));
    act(() => result.current.setPage(3));
    expect(result.current.pageItems).toEqual(items.slice(40));
  });

  it('goes to the last page with Infinity and stays in range when the list shrinks', () => {
    const { result, rerender } = renderHook(({ list }) => usePagination(list, 20), { initialProps: { list: items } });
    act(() => result.current.setPage(Infinity));
    expect(result.current.page).toBe(3);
    rerender({ list: items.slice(0, 5) });
    expect(result.current.page).toBe(1);
    expect(result.current.pageItems).toEqual(items.slice(0, 5));
  });
});

describe('pageNumbers', () => {
  it('shows first, last and the neighbours of the current page', () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(1, 37)).toEqual([1, 2, '…', 37]);
    expect(pageNumbers(10, 37)).toEqual([1, '…', 9, 10, 11, '…', 37]);
    expect(pageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});
