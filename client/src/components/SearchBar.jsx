import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { IconSearch, IconX } from './icons';
import { Spinner } from './ui';

const TYPE_LABEL = {
  subject: 'Subject',
  month: 'Month',
  date: 'Date',
  status: 'Status',
  profile: 'Profile',
};

/**
 * Instant, case-insensitive search with server-generated suggestions.
 * Debounced so typing stays responsive; suggestions come from the student's own
 * synchronized records only.
 */
export default function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search subjects, dates, months…',
  autoFocus = false,
  showSuggestions = true,
  size = 'md',
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!showSuggestions) return;
    const query = String(value || '').trim();
    if (query.length < 1) {
      setSuggestions([]);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await api.attendance.suggestions(query);
        setSuggestions(data.suggestions || []);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [value, showSuggestions]);

  useEffect(() => {
    const onClick = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const commit = (nextValue) => {
    setOpen(false);
    setHighlight(-1);
    if (onChange) onChange(nextValue);
    if (onSubmit) onSubmit(nextValue);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setHighlight((current) => Math.min(suggestions.length - 1, current + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((current) => Math.max(-1, current - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (highlight >= 0 && suggestions[highlight]) commit(suggestions[highlight].value);
      else commit(value);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setHighlight(-1);
    }
  };

  const pick = (suggestion) => {
    if (suggestion.type === 'profile') {
      navigate(`/search?q=${encodeURIComponent(suggestion.value)}`);
      setOpen(false);
      return;
    }
    commit(suggestion.value);
  };

  const height = size === 'lg' ? 'h-12' : 'h-10';

  return (
    <div ref={boxRef} className="relative w-full">
      <div className="relative">
        <span className="muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
          <IconSearch size={16} />
        </span>
        <input
          type="search"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls="search-suggestions"
          aria-autocomplete="list"
          autoFocus={autoFocus}
          className={`input ${height} pl-9 pr-9`}
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            onChange?.(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          {loading ? (
            <Spinner size={14} />
          ) : value ? (
            <button
              type="button"
              aria-label="Clear search"
              className="muted rounded-md p-0.5 hover:opacity-70"
              onClick={() => {
                commit('');
                setSuggestions([]);
              }}
            >
              <IconX size={15} />
            </button>
          ) : null}
        </div>
      </div>

      {showSuggestions && open && suggestions.length > 0 ? (
        <ul
          id="search-suggestions"
          role="listbox"
          className="panel absolute z-40 mt-1.5 max-h-72 w-full overflow-auto p-1.5"
        >
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.type}-${suggestion.value}`} role="option" aria-selected={index === highlight}>
              <button
                type="button"
                onMouseEnter={() => setHighlight(index)}
                onClick={() => pick(suggestion)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs"
                style={{ background: index === highlight ? 'var(--accent-soft)' : 'transparent' }}
              >
                <span className="truncate font-medium">{suggestion.label}</span>
                <span className="chip">{TYPE_LABEL[suggestion.type] || suggestion.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
