/**
 * Who is logged in (client state). The session itself lives in httpOnly cookies;
 * this slice only mirrors the user returned by the auth service.
 */
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { ApiError, getErrorMessage } from '../api/errors';
import * as authService from '../services/authService';
import type { AuthUser } from '../services/types';

/** 'error' = the session could not be checked (server down), which is NOT the same as logged out. */
export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  /** True after the user pressed "Log out" (so it is not treated as an expired session). */
  signedOut: boolean;
  /** Message to show when `status === 'error'`. */
  error: string | null;
}

const initialState: AuthState = { user: null, status: 'loading', signedOut: false, error: null };

/**
 * Loads the current user from `/auth/me`.
 * 401 → `null` (no valid session). Any other failure → rejected with a message (server problem).
 */
export const loadUser = createAsyncThunk<AuthUser | null, void, { rejectValue: string }>(
  'auth/loadUser',
  async (_arg, { rejectWithValue }) => {
    try {
      return await authService.me();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/** Logs out locally even if the request fails. */
export const logout = createAsyncThunk('auth/logout', () =>
  authService.logout().catch(() => undefined),
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /**
     * Login itself runs in `useAuth().login` (not a thunk): a thunk would turn the thrown ApiError
     * into a plain object, and the form needs the real ApiError (401 vs 429 vs network).
     */
    loggedIn(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      state.status = 'authenticated';
      state.signedOut = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadUser.pending, (state) => {
        // Keep a known user on screen while re-checking; only show the loader on the first check.
        if (state.status !== 'authenticated') state.status = 'loading';
        state.error = null;
      })
      .addCase(loadUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = action.payload ? 'authenticated' : 'unauthenticated';
      })
      .addCase(loadUser.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not check your session.';
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
        state.signedOut = true;
      });
  },
});

export const { loggedIn } = authSlice.actions;
export default authSlice.reducer;
