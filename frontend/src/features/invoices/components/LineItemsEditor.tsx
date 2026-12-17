'use client';

import { Copy, Plus, Trash2 } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useFieldArray, useWatch, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { cn } from '../../../lib/cn';
import { formatMoney, previewLineTotal } from '../../../lib/money';
import { EMPTY_LINE, type InvoiceFormValues } from '../forms/invoiceSchema';

interface LineItemsEditorProps {
  control: Control<InvoiceFormValues>;
  register: UseFormRegister<InvoiceFormValues>;
  errors: FieldErrors<InvoiceFormValues>;
  disabled?: boolean;
}

/**
 * Editable line items: add, duplicate, remove; Enter in the last row adds a new row.
 * A grid row on desktop, a stacked card on phones. Line totals update live.
 */
export function LineItemsEditor({ control, register, errors, disabled }: LineItemsEditorProps) {
  const { fields, append, insert, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });

  function addRow() {
    append({ ...EMPTY_LINE }, { shouldFocus: true, focusName: `items.${fields.length}.description` });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      event.preventDefault(); // never submit the whole form from a row
      if (index === fields.length - 1) addRow();
    }
  }

  const listError = errors.items?.root?.message ?? errors.items?.message;

  return (
    <div>
      {/* Column headings (desktop) */}
      <div className="hidden grid-cols-[minmax(0,1fr)_96px_140px_130px_76px] gap-3 px-1 pb-2 text-xs font-semibold tracking-wide text-muted uppercase md:grid">
        <span>Description</span>
        <span>Qty</span>
        <span>Unit price</span>
        <span className="text-right">Amount</span>
        <span className="sr-only">Actions</span>
      </div>

      <ol className="flex flex-col gap-3">
        {fields.map((field, index) => {
          const rowErrors = errors.items?.[index];
          const lineTotal = previewLineTotal(items?.[index]?.quantity, items?.[index]?.unitPrice);
          const ids = {
            description: `items-${index}-description`,
            quantity: `items-${index}-quantity`,
            unitPrice: `items-${index}-unitPrice`,
          };
          return (
            <li
              key={field.id}
              className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface/50 p-3 md:grid-cols-[minmax(0,1fr)_96px_140px_130px_76px] md:items-start md:border-0 md:bg-transparent md:p-1"
            >
              <div className="col-span-2 md:col-span-1">
                <label htmlFor={ids.description} className="mb-1 block text-xs font-medium text-muted md:sr-only">
                  Item {index + 1} description
                </label>
                <Input
                  id={ids.description}
                  placeholder="e.g. Website design"
                  disabled={disabled}
                  aria-invalid={rowErrors?.description ? true : undefined}
                  aria-describedby={rowErrors?.description ? `${ids.description}-error` : undefined}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  {...register(`items.${index}.description`)}
                />
                <RowError id={`${ids.description}-error`} message={rowErrors?.description?.message} />
              </div>

              <div>
                <label htmlFor={ids.quantity} className="mb-1 block text-xs font-medium text-muted md:sr-only">
                  Quantity
                </label>
                <Input
                  id={ids.quantity}
                  inputMode="numeric"
                  disabled={disabled}
                  aria-invalid={rowErrors?.quantity ? true : undefined}
                  aria-describedby={rowErrors?.quantity ? `${ids.quantity}-error` : undefined}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  className="tabular-nums"
                  {...register(`items.${index}.quantity`)}
                />
                <RowError id={`${ids.quantity}-error`} message={rowErrors?.quantity?.message} />
              </div>

              <div>
                <label htmlFor={ids.unitPrice} className="mb-1 block text-xs font-medium text-muted md:sr-only">
                  Unit price (₹)
                </label>
                <Input
                  id={ids.unitPrice}
                  inputMode="decimal"
                  placeholder="0.00"
                  prefix="₹"
                  disabled={disabled}
                  aria-invalid={rowErrors?.unitPrice ? true : undefined}
                  aria-describedby={rowErrors?.unitPrice ? `${ids.unitPrice}-error` : undefined}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  className="tabular-nums"
                  {...register(`items.${index}.unitPrice`)}
                />
                <RowError id={`${ids.unitPrice}-error`} message={rowErrors?.unitPrice?.message} />
              </div>

              <div className="flex items-center justify-between md:h-10 md:justify-end">
                <span className="text-xs font-medium text-muted md:hidden">Amount</span>
                <span className="font-semibold tabular-nums" aria-label={`Line ${index + 1} amount`}>
                  {formatMoney(lineTotal)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-0.5 md:h-10">
                <button
                  type="button"
                  onClick={() => insert(index + 1, { ...(items?.[index] ?? EMPTY_LINE) })}
                  disabled={disabled}
                  aria-label={`Duplicate item ${index + 1}`}
                  title="Duplicate"
                  className="focus-ring rounded-lg p-2 text-muted hover:bg-surface hover:text-text disabled:opacity-40"
                >
                  <Copy className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={disabled || fields.length === 1}
                  aria-label={`Remove item ${index + 1}`}
                  title={fields.length === 1 ? 'An invoice needs at least one item' : 'Remove'}
                  className="focus-ring rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {listError && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {listError}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={addRow} disabled={disabled} leftIcon={<Plus className="size-4" aria-hidden />}>
          Add line item
        </Button>
        <span className={cn('hidden text-xs text-muted sm:inline')}>Tip: press Enter in the last row to add another.</span>
      </div>
    </div>
  );
}

function RowError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-xs font-medium text-danger">
      {message}
    </p>
  );
}
