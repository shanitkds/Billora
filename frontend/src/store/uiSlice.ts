/** Layout preferences (client state): sidebar, mobile drawer and colour theme. */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type Theme = 'light' | 'dark';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  theme: Theme;
}

const initialState: UiState = { sidebarCollapsed: false, mobileNavOpen: false, theme: 'light' };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    /** Restores saved preferences after the first client render (avoids a hydration mismatch). */
    hydrateUi(state, action: PayloadAction<Partial<Pick<UiState, 'sidebarCollapsed' | 'theme'>>>) {
      Object.assign(state, action.payload);
    },
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
    },
  },
});

export const { hydrateUi, toggleSidebar, setMobileNavOpen, toggleTheme } = uiSlice.actions;
export default uiSlice.reducer;
