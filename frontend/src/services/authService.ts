import { api } from '../api/apiClient';
import type { AuthUser, LoginInput, LoginResult } from './types';

/** Logs in; the server sets the session + CSRF cookies. */
export async function login(input: LoginInput): Promise<LoginResult> {
  const { data } = await api.post<LoginResult>('/auth/login', input, { skipAuth: true });
  return { user: data.user, csrfToken: data.csrfToken };
}

/** Clears all auth cookies. */
export async function logout(): Promise<void> {
  await api.post<{ loggedOut: true }>('/auth/logout', undefined, { skipAuth: true });
}

/** Current user (also re-issues the CSRF cookie). */
export async function me(): Promise<AuthUser> {
  const { data } = await api.get<{ user: AuthUser }>('/auth/me');
  return data.user;
}
