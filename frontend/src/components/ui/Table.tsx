import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Scroll wrapper + table. On phones, pages usually render `MobileList` instead. */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full border-collapse text-left text-sm', className)} {...props} />
    </div>
  );
}

export function THead({ className, ...props }: ComponentProps<'thead'>) {
  return <thead className={cn('bg-surface text-xs font-semibold tracking-wide text-muted uppercase', className)} {...props} />;
}

export function TBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody className={cn('divide-y divide-border', className)} {...props} />;
}

export function TH({ className, ...props }: ComponentProps<'th'>) {
  return <th scope="col" className={cn('px-5 py-3 font-semibold whitespace-nowrap', className)} {...props} />;
}

export function TD({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('px-5 py-3.5 align-middle', className)} {...props} />;
}

interface TRProps extends ComponentProps<'tr'> {
  /** Makes the whole row clickable and keyboard-accessible (Enter / Space). */
  onActivate?: () => void;
}

export function TR({ onActivate, className, ...props }: TRProps) {
  const interactive = Boolean(onActivate);
  function onKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate?.();
    }
  }
  return (
    <tr
      className={cn(
        'transition-colors',
        interactive && 'focus-ring cursor-pointer hover:bg-surface focus-visible:bg-surface',
        className,
      )}
      onClick={onActivate}
      onKeyDown={interactive ? onKeyDown : undefined}
      tabIndex={interactive ? 0 : undefined}
      {...props}
    />
  );
}

/**
 * Responsive list: a table from `md` up, stacked cards on phones.
 * Each page passes how to render a row both ways.
 */
interface ResponsiveListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  table: ReactNode;
  renderCard: (item: T) => ReactNode;
}

export function ResponsiveList<T>({ items, getKey, table, renderCard }: ResponsiveListProps<T>) {
  return (
    <>
      <div className="hidden md:block">{table}</div>
      <ul className="divide-y divide-border md:hidden">
        {items.map((item) => (
          <li key={getKey(item)}>{renderCard(item)}</li>
        ))}
      </ul>
    </>
  );
}
