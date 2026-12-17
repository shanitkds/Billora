import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { controlClasses, Field } from './Field';

interface InputProps extends Omit<ComponentProps<'input'>, 'prefix'> {
  /** Shown inside the field on the left, e.g. "₹" or an icon. */
  prefix?: ReactNode;
  suffix?: ReactNode;
}

/** A bare input (use inside <Field> or with your own label). */
export function Input({ prefix, suffix, className, ...props }: InputProps) {
  if (!prefix && !suffix) {
    return <input className={cn(controlClasses, 'h-10', className)} {...props} />;
  }
  return (
    <div className="relative">
      {prefix && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted">
          {prefix}
        </span>
      )}
      <input
        className={cn(controlClasses, 'h-10', prefix && 'pl-8', suffix && 'pr-10', className)}
        {...props}
      />
      {suffix && <span className="absolute inset-y-0 right-2 flex items-center">{suffix}</span>}
    </div>
  );
}

interface TextFieldProps extends InputProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  hideLabel?: boolean;
}

/** Labelled input with hint and error: `<TextField label="Email" error={errors.email?.message} {...register('email')} />` */
export function TextField({ label, hint, error, hideLabel, required, id, className, ...props }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id} className={className}>
      {(control) => <Input required={required} {...control} {...props} />}
    </Field>
  );
}
