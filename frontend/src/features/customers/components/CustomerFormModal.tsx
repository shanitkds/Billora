'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError, getErrorMessage } from '../../../api/errors';
import { Button } from '../../../components/ui/Button';
import { TextField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { TextareaField } from '../../../components/ui/Textarea';
import { cn } from '../../../lib/cn';
import { applyServerErrors } from '../../../lib/formErrors';
import { useToast } from '../../../providers/ToastProvider';
import type { Customer } from '../../../services/types';
import { useCreateCustomer, useUpdateCustomer } from '../api';
import {
  customerFormSchema,
  customerToFormValues,
  emptyCustomerForm,
  formValuesToCustomerInput,
  type CustomerFormInput,
  type CustomerFormValues,
} from '../forms/customerSchema';

const BASIC_FIELDS = ['name', 'email', 'phone', 'companyName'];

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  /** Edit this customer; omit to create a new one. */
  customer?: Customer;
  /** Pre-fills the name when creating (e.g. from the invoice customer search). */
  defaultName?: string;
  onSaved?: (customer: Customer) => void;
}

/** Create / edit customer. Used on the Customers pages and inline from the invoice editor. */
export function CustomerFormModal(props: CustomerFormModalProps) {
  // Mounting the dialog only while open gives a fresh form every time it opens.
  return props.open ? <CustomerFormDialog {...props} /> : null;
}

function CustomerFormDialog({ open, onClose, customer, defaultName, onSaved }: CustomerFormModalProps) {
  const isEdit = Boolean(customer);
  const [initialValues] = useState(() => (customer ? customerToFormValues(customer) : emptyCustomerForm(defaultName)));
  const toast = useToast();
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const [showMore, setShowMore] = useState(() =>
    Boolean(
      initialValues.companyName ||
        initialValues.gstin ||
        initialValues.notes ||
        Object.values(initialValues.address).some(Boolean),
    ),
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormInput, unknown, CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: initialValues,
  });

  const onSubmit = handleSubmit(async (values) => {
    const input = formValuesToCustomerInput(values);
    try {
      const saved = customer
        ? await updateCustomer.mutateAsync({ id: customer.id, input })
        : await createCustomer.mutateAsync(input);
      toast.success(isEdit ? 'Customer updated' : 'Customer added', saved.name);
      onSaved?.(saved);
      onClose();
    } catch (error) {
      if (applyServerErrors(error, setError)) {
        // Open the extra section when a server error points into it.
        if (error instanceof ApiError && Object.keys(error.details ?? {}).some((key) => !BASIC_FIELDS.includes(key))) {
          setShowMore(true);
        }
        return;
      }
      toast.error(isEdit ? 'Could not update customer' : 'Could not add customer', getErrorMessage(error));
    }
  });

  const formId = 'customer-form';
  const addressErrors = errors.address;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit customer' : 'New customer'}
      description={isEdit ? 'Changes apply to new invoices. Existing invoices keep their billing details.' : 'Name and email are required.'}
      size="lg"
      dismissible={!isSubmitting}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Add customer'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.stopPropagation(); // never submit a parent form (e.g. the invoice editor)
          void onSubmit(event);
        }}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <TextField label="Full name" required autoComplete="off" data-autofocus error={errors.name?.message} {...register('name')} />
        <TextField label="Email" type="email" required autoComplete="off" error={errors.email?.message} {...register('email')} />
        <TextField label="Phone" type="tel" hint="Optional" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Company" hint="Optional" error={errors.companyName?.message} {...register('companyName')} />

        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={() => setShowMore((value) => !value)}
            aria-expanded={showMore}
            aria-controls="customer-more"
            className="focus-ring inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-primary"
          >
            <ChevronDown className={cn('size-4 transition-transform', showMore && 'rotate-180')} aria-hidden />
            {showMore ? 'Hide' : 'More'} details (GSTIN, address, notes)
          </button>
        </div>

        <div id="customer-more" hidden={!showMore} className="contents">
          {showMore && (
            <>
              <TextField
                label="GSTIN"
                placeholder="22AAAAA0000A1Z5"
                className="sm:col-span-2"
                error={errors.gstin?.message}
                {...register('gstin')}
              />
              <TextField label="Address line 1" className="sm:col-span-2" error={addressErrors?.line1?.message} {...register('address.line1')} />
              <TextField label="Address line 2" className="sm:col-span-2" error={addressErrors?.line2?.message} {...register('address.line2')} />
              <TextField label="City" error={addressErrors?.city?.message} {...register('address.city')} />
              <TextField label="State" error={addressErrors?.state?.message} {...register('address.state')} />
              <TextField label="Postal code" error={addressErrors?.postalCode?.message} {...register('address.postalCode')} />
              <TextField label="Country" error={addressErrors?.country?.message} {...register('address.country')} />
              <TextareaField label="Notes" className="sm:col-span-2" rows={3} error={errors.notes?.message} {...register('notes')} />
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}
