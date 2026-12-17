import { AlertCircle, RotateCw } from 'lucide-react';
import { getErrorMessage } from '../../api/errors';
import { cn } from '../../lib/cn';
import { Button } from './Button';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}

/** Shown when a query fails: the message plus a Retry button. */
export function ErrorState({ error, onRetry, title = 'Could not load data', className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <AlertCircle className="size-6" aria-hidden />
      </div>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{getErrorMessage(error)}</p>
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry} leftIcon={<RotateCw className="size-4" aria-hidden />}>
          Try again
        </Button>
      )}
    </div>
  );
}
