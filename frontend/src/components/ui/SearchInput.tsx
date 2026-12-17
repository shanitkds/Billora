'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDebounce } from '../../hooks/useDebounce';
import { cn } from '../../lib/cn';
import { Input } from './Input';

interface SearchInputProps {
  value: string;
  /** Called with the debounced value. */
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}

/** Search box with icon, clear button and a 300 ms debounce. */
export function SearchInput({ value, onChange, placeholder = 'Search…', label = 'Search', className }: SearchInputProps) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const debounced = useDebounce(text);

  // Follow outside changes (e.g. the Back button changes the URL) – adjusted during render, no effect.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced text
  }, [debounced]);

  return (
    <div className={cn('w-full sm:max-w-xs', className)}>
      <label className="sr-only" htmlFor="search">
        {label}
      </label>
      <Input
        id="search"
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        prefix={<Search className="size-4" aria-hidden />}
        suffix={
          text ? (
            <button
              type="button"
              onClick={() => setText('')}
              aria-label="Clear search"
              className="focus-ring rounded-md p-1 text-muted hover:text-text"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : undefined
        }
        className="[&::-webkit-search-cancel-button]:hidden"
      />
    </div>
  );
}
