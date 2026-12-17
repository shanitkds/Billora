/**
 * Redux store: CLIENT state only (who is logged in, layout preferences).
 * Server data (customers, invoices, dashboard, notifications) lives in TanStack Query.
 */
import { configureStore, type UnknownAction } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import uiReducer from './uiSlice';

/**
 * Hand-written instead of `combineReducers`: its reducer-shape probe calls `Math.random()`,
 * which Next's Cache Components forbids while prerendering a page.
 */
function rootReducer(state: { auth?: ReturnType<typeof authReducer>; ui?: ReturnType<typeof uiReducer> } | undefined, action: UnknownAction) {
  return {
    auth: authReducer(state?.auth, action),
    ui: uiReducer(state?.ui, action),
  };
}

export function makeStore() {
  return configureStore({ reducer: rootReducer });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
