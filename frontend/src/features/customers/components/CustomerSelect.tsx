'use client';

import { Check, Plus, Search, UserRound } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Avatar } from '../../../components/ui/Avatar';
import { Button } from '../../../components/ui/Button';
import { controlClasses } from '../../../components/ui/Field';
import { Spinner } from '../../../components/ui/Spinner';
import { useClickOutside } from '../../../hooks/useClickOutside';
import { useDebounce } from '../../../hooks/useDebounce';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { cn } from '../../../lib/cn';
import type { Customer } from '../../../services/types';
import { useCustomer, useCustomers } from '../api';
import { CustomerFormModal } from './CustomerFormModal';

type BasicCustomer = Pick<Customer, 'id' | 'name' | 'email'> & Partial<Pick<Customer, 'companyName'>>;

interface CustomerSelectProps {
  value: string;
  onChange: (customerId: string) => void;
  /** Name/email to show for an already selected customer (edit mode) before anything loads. */
  initialCustomer?: BasicCustomer;
  error?: string;
  disabled?: boolean;
}

const CREATE_OPTION = '__create__';

/**
 * Searchable customer picker (ARIA combobox) with an inline "+ Create new customer" option.
 * Creating a customer here selects it right away, so the invoice form is never left.
 */
export function CustomerSelect({ value, onChange, initialCustomer, error, disabled }: CustomerSelectProps) {
  const inputId = useId();
  const listboxId = useId();
  const errorId = `${inputId}-error`;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selected, setSelected] = useState<BasicCustomer | undefined>(initialCustomer);
  const createModal = useDisclosure();

  const search = useDebounce(query.trim(), 250);
  const { data, isFetching } = useCustomers({ q: search || undefined, page: 1, limit: 20 });
  const options = data?.items ?? [];

  // Pre-selected by id only (e.g. /invoices/new?customerId=…): load the name.
  const needsLookup = Boolean(value) && selected?.id !== value;
  const { data: lookedUp } = useCustomer(needsLookup ? value : '');
  const current = selected?.id === value ? selected : lookedUp?.id === value ? lookedUp : undefined;

  useClickOutside(wrapperRef, () => setOpen(false), open);

  const allOptions: (Customer | typeof CREATE_OPTION)[] = [...options, CREATE_OPTION];

  function choose(customer: BasicCustomer) {
    setSelected(customer);
    onChange(customer.id);
    setQuery('');
    setOpen(false);
  }

  function pick(index: number) {
    const option = allOptions[index];
    if (!option) return;
    if (option === CREATE_OPTION) {
      setOpen(false);
      createModal.open();
    } else {
      choose(option);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, allOptions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open) pick(activeIndex);
      else setOpen(true);
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
    }
  }


  return (
    <div ref={wrapperRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          Customer<span className="ml-0.5 text-danger" aria-hidden>*</span>
        </label>
        <button
          type="button"
          onClick={createModal.open}
          disabled={disabled}
          className="focus-ring inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline disabled:opacity-50"
        >
          <Plus className="size-3.5" aria-hidden />
          New customer
        </button>
      </div>

      {value && current ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft/40 p-3">
          <Avatar name={current.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{current.name}</p>
            <p className="truncate text-xs text-muted">{current.companyName ? `${current.companyName} · ` : ''}{current.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              onChange('');
              setOpen(true);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            Change
          </Button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            ref={inputRef}
            id={inputId}
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={open ? `${listboxId}-${activeIndex}` : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            autoComplete="off"
            disabled={disabled}
            placeholder="Search customers by name, email or company"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className={cn(controlClasses, 'h-11 pr-9 pl-9')}
          />
          {isFetching && <Spinner className="absolute top-1/2 right-3 -translate-y-1/2 text-muted" />}

          {open && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Customers"
              className="animate-scale-in absolute z-30 mt-2 max-h-72 w-full origin-top overflow-y-auto rounded-xl border border-border bg-bg p-1 shadow-xl shadow-black/10"
            >
              {options.length === 0 && !isFetching && (
                <li className="flex items-center gap-2 px-3 py-3 text-sm text-muted">
                  <UserRound className="size-4" aria-hidden />
                  {search ? `No customers match “${search}”.` : 'No customers yet: create one.'}
                </li>
              )}
              {allOptions.map((option, index) => {
                const active = index === activeIndex;
                const isCreate = option === CREATE_OPTION;
                return (
                  <li
                    key={isCreate ? CREATE_OPTION : option.id}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={!isCreate && option.id === value}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()} // keep focus in the input
                    onClick={() => pick(index)}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2',
                      active && 'bg-surface',
                      isCreate && 'mt-1 border-t border-border pt-2.5 font-medium text-primary',
                    )}
                  >
                    {isCreate ? (
                      <>
                        <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft">
                          <Plus className="size-4" aria-hidden />
                        </span>
                        <span className="text-sm">
                          Create new customer{query.trim() && <> “{query.trim()}”</>}
                        </span>
                      </>
                    ) : (
                      <>
                        <Avatar name={option.name} className="size-8" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{option.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {option.companyName ? `${option.companyName} · ` : ''}
                            {option.email}
                          </span>
                        </span>
                        {option.id === value && <Check className="size-4 text-primary" aria-hidden />}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <CustomerFormModal
        open={createModal.isOpen}
        onClose={createModal.close}
        defaultName={query.trim()}
        onSaved={choose}
      />
    </div>
  );
}
