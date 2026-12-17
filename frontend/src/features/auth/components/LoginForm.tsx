'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError, getErrorMessage, isConnectionError } from '../../../api/errors';
import { safeNext } from '../../../components/layout/GuestGuard';
import { Button } from '../../../components/ui/Button';
import { TextField } from '../../../components/ui/Input';
import { useAuth } from '../../../providers/AuthProvider';
import { useToast } from '../../../providers/ToastProvider';
import { loginSchema, type LoginValues } from '../forms/loginSchema';

/** Toast title + text for a failed sign-in. The server's own message is used when it sent one. */
function loginErrorToast(error: unknown): { title: string; description: string } {
  if (error instanceof ApiError && error.status === 401) {
    return { title: 'Incorrect email or password', description: 'Check your details and try again.' };
  }
  if (error instanceof ApiError && error.status === 429) {
    return { title: 'Too many attempts', description: getErrorMessage(error) };
  }
  if (isConnectionError(error)) {
    return { title: "Can't reach the server", description: getErrorMessage(error) };
  }
  return { title: 'Sign in failed', description: getErrorMessage(error) };
}

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const toast = useToast();

  // Arrived here because the session ended (?reason=expired): say so once, then tidy the URL.
  const reason = searchParams.get('reason');
  const shownReason = useRef(false);
  useEffect(() => {
    if (reason !== 'expired' || shownReason.current) return;
    shownReason.current = true;
    toast.info('Your session has expired', 'Please sign in again to continue.');
    const next = searchParams.get('next');
    router.replace(next ? `/login?next=${encodeURIComponent(next)}` : '/login', { scroll: false });
  }, [reason, searchParams, router, toast]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`, 'You are signed in.');
      router.replace(safeNext(searchParams.get('next')));
    } catch (error) {
      // Errors are shown only as a toast; field validation stays under each input.
      const { title, description } = loginErrorToast(error);
      toast.error(title, description);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        required
        error={errors.email?.message}
        {...register('email')}
      />

      <TextField
        label="Password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        placeholder="••••••••"
        required
        error={errors.password?.message}
        suffix={
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="focus-ring rounded-md p-1.5 text-muted hover:text-text"
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        }
        {...register('password')}
      />

      <Button type="submit" size="lg" loading={isSubmitting} leftIcon={<LogIn className="size-4" aria-hidden />}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
