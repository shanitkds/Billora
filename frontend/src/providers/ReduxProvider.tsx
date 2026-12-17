'use client';

import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { makeStore } from '../store';
import { hydrateUi, type Theme } from '../store/uiSlice';

const UI_STORAGE_KEY = 'billora_ui';

/** One store per browser tab. UI preferences are saved to localStorage and the theme is applied to <html>. */
export function ReduxProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(UI_STORAGE_KEY) ?? '{}') as {
        sidebarCollapsed?: boolean;
        theme?: Theme;
      };
      store.dispatch(hydrateUi(saved));
    } catch {
      // ignore broken storage
    }

    let previous = store.getState().ui;
    return store.subscribe(() => {
      const { ui } = store.getState();
      if (ui === previous) return;
      previous = ui;
      document.documentElement.classList.toggle('dark', ui.theme === 'dark');
      localStorage.setItem(
        UI_STORAGE_KEY,
        JSON.stringify({ sidebarCollapsed: ui.sidebarCollapsed, theme: ui.theme }),
      );
    });
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}
