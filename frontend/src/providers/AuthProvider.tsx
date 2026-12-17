'use client';

/**
 * Who is logged in. The state lives in Redux (`authSlice`); this file loads it once
 * and gives components a small facade:
 *
 *   const { user, status, login, logout } = useAuth();
 */

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import * as authService from '../services/authService';
import type { AuthUser, LoginInput } from '../services/types';
import { loadUser, loggedIn, logout as logoutThunk } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { useToast } from './ToastProvider';

/** Checks the session once when the app opens. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(loadUser());
  }, [dispatch]);

  return children;
}

export function useAuth() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user, status } = useAppSelector((state) => state.auth);

  /** Throws the ApiError on bad credentials so the form can show the right message. */
  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const { user } = await authService.login(input);
      dispatch(loggedIn(user));
      return user;
    },
    [dispatch],
  );

  const logout = useCallback(async () => {
    await dispatch(logoutThunk());
    queryClient.clear(); // no data of the previous user may stay in the cache
    toast.success('Signed out', 'See you next time.');
    router.replace('/login');
  }, [dispatch, queryClient, router, toast]);

  const refreshUser = useCallback(async () => {
    await dispatch(loadUser());
  }, [dispatch]);

  return { user, status, login, logout, refreshUser };
}
