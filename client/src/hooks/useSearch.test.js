import { renderHook, act } from '@testing-library/react';
import { useSearch } from './useSearch';

const athletes = [
  { first_name: 'Ana', last_name: 'Kim', club: 'Tiger Dojang' },
  { first_name: 'Luka', last_name: 'Beridze', club: 'Dragon TKD' },
  { first_name: 'Mariam', last_name: 'Kimadze', club: null },
];
const fields = ['first_name', 'last_name', 'club'];

test('returns every item when the search is empty', () => {
  const { result } = renderHook(() => useSearch(athletes, fields));
  expect(result.current.filtered).toHaveLength(3);
  expect(result.current.total).toBe(3);
});

test('matches any listed field, case-insensitively', () => {
  const { result } = renderHook(() => useSearch(athletes, fields));
  act(() => result.current.setSearch('KIM'));
  expect(result.current.filtered.map(a => a.first_name)).toEqual(['Ana', 'Mariam']);
  expect(result.current.count).toBe(2);

  act(() => result.current.setSearch('dragon'));
  expect(result.current.filtered.map(a => a.first_name)).toEqual(['Luka']);
});

test('ignores whitespace-only searches and copes with a missing list', () => {
  const { result } = renderHook(() => useSearch(athletes, fields));
  act(() => result.current.setSearch('   '));
  expect(result.current.filtered).toHaveLength(3);

  const empty = renderHook(() => useSearch(undefined, fields));
  expect(empty.result.current.filtered).toEqual([]);
  expect(empty.result.current.total).toBe(0);
});
