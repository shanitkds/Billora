'use client';

import { ChevronDown, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../providers/AuthProvider';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { toggleTheme } from '../../store/uiSlice';
import { Avatar } from '../ui/Avatar';
import { Dropdown } from '../ui/Dropdown';

const itemClasses =
  'focus-ring flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-text hover:bg-surface';

export function UserMenu() {
  const { user, logout } = useAuth();
  const dispatch = useAppDispatch();
  const theme = useAppSelector((state) => state.ui.theme);
  const name = user?.name ?? 'Account';

  return (
    <Dropdown
      className="w-60 p-1.5"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label="Account menu"
          className="focus-ring flex items-center gap-2 rounded-xl p-1 pr-2 transition-colors hover:bg-surface"
        >
          <Avatar name={name} className="size-8" />
          <span className="hidden max-w-32 truncate text-sm font-medium md:block">{name}</span>
          <ChevronDown className="hidden size-4 text-muted md:block" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="border-b border-border px-3 pt-2 pb-3">
            <p className="truncate text-sm font-semibold">{name}</p>
            {user?.email && <p className="truncate text-xs text-muted">{user.email}</p>}
          </div>
          <div className="pt-1.5">
            <button type="button" className={itemClasses} onClick={() => dispatch(toggleTheme())}>
              {theme === 'dark' ? <Sun className="size-4 text-muted" aria-hidden /> : <Moon className="size-4 text-muted" aria-hidden />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              className={`${itemClasses} text-danger`}
              onClick={() => {
                close();
                void logout();
              }}
            >
              <LogOut className="size-4" aria-hidden />
              Log out
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
