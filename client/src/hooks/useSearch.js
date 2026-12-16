import { useState, useMemo } from 'react';

/**
 * Search + filter hook for arrays.
 * @param {Array} items - full list
 * @param {Array<string>} fields - object keys to search in
 * @returns {{ search: string, setSearch: Function, filtered: Array, count: number }}
 */
export function useSearch(items, fields = ['name']) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return items || [];
    const q = search.toLowerCase();
    return (items || []).filter(item =>
      fields.some(f => String(item[f] || '').toLowerCase().includes(q))
    );
  }, [items, search, fields]);

  return { search, setSearch, filtered, count: filtered.length, total: (items || []).length };
}
