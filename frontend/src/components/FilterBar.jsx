import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { STATUS_OPTIONS } from '../utils/format.js';
import { Input, Select } from './ui.jsx';

/** Status filter + optional debounced search box for claim lists. */
export default function FilterBar({ status, onStatusChange, search, onSearchChange, showStatus = true, searchPlaceholder = 'Search…' }) {
  const [text, setText] = useState(search ?? '');

  useEffect(() => {
    if (!onSearchChange) return undefined;
    const t = setTimeout(() => {
      if (text !== (search ?? '')) onSearchChange(text);
    }, 350);
    return () => clearTimeout(t);
  }, [text, search, onSearchChange]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {onSearchChange && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-56 pl-9"
            aria-label="Search"
          />
        </div>
      )}
      {showStatus && (
        <Select value={status} onChange={(e) => onStatusChange(e.target.value)} className="w-40" aria-label="Filter by status">
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
