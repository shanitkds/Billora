import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** The ids a control needs to be linked to its label, hint and error. */
export interface FieldControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

interface FieldProps {
  label: ReactNode;
  /** Used as the control id; generated when omitted. */
  id?: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  /** Hides the label visually but keeps it for screen readers. */
  hideLabel?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/**
 * Label + control + hint + error, wired for accessibility:
 * `<label htmlFor>`, `aria-invalid` and `aria-describedby` pointing to the error/hint.
 */
export function Field({ label, id, hint, error, required, hideLabel, className, children }: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={controlId} className={cn('text-sm font-medium', hideLabel && 'sr-only')}>
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        )}
      </label>
      {children({
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shared look of every text-like control. */
export const controlClasses = cn(
  'w-full rounded-lg border border-border bg-bg px-3 text-sm text-text shadow-xs transition-colors',
  'placeholder:text-muted/70 hover:border-muted/50',
  'focus:border-primary focus:ring-3 focus:ring-primary/20 focus:outline-none',
  'disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70',
  'aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20',
);
