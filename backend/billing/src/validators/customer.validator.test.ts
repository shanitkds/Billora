import { describe, expect, it } from 'vitest';
import { customerSchema } from './customer.validator';

const base = { name: 'Acme Traders', email: 'Accounts@Acme.in' };

describe('customerSchema', () => {
  it('accepts only the required fields', () => {
    const result = customerSchema.parse(base);
    expect(result).toEqual({ name: 'Acme Traders', email: 'accounts@acme.in' });
  });

  it('accepts every extra field and upper-cases the GSTIN', () => {
    const result = customerSchema.parse({
      ...base,
      phone: '+91 98450 12345',
      companyName: 'Acme Traders Pvt Ltd',
      gstin: '29abcde1234f1z5',
      address: { line1: '42, 2nd Cross', city: 'Bengaluru', postalCode: '560038' },
      notes: 'Pays on time',
    });
    expect(result.gstin).toBe('29ABCDE1234F1Z5');
    expect(result.address).toEqual({ line1: '42, 2nd Cross', city: 'Bengaluru', postalCode: '560038' });
  });

  it('treats blank form inputs as "not set"', () => {
    const result = customerSchema.parse({
      ...base,
      phone: '',
      companyName: '  ',
      gstin: '',
      notes: '',
      address: { line1: '', line2: '', city: ' ', state: '', postalCode: '', country: '' },
    });
    expect(result.phone).toBeUndefined();
    expect(result.companyName).toBeUndefined();
    expect(result.gstin).toBeUndefined();
    expect(result.notes).toBeUndefined();
    expect(result.address).toBeUndefined();
  });

  it('rejects an invalid GSTIN and postal code', () => {
    const result = customerSchema.safeParse({
      ...base,
      gstin: '12345',
      address: { postalCode: '56@038' },
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['gstin', 'address.postalCode']));
  });
});
