import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Browsers send the refresh token as a cookie; API clients may send it in the body. */
export const refreshSchema = z
  .object({ refreshToken: z.string().min(1).max(2048).optional() })
  .optional(); // a cookie-only request has no body at all

export type RefreshInput = z.infer<typeof refreshSchema>;
