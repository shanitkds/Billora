'use client';

import { createContext, useContext } from 'react';

/** `true` while the real-time socket is connected (set by `SocketProvider`). */
export const SocketStatusContext = createContext(false);

/** Lets data hooks switch polling off while live updates arrive over the socket. */
export function useSocketStatus(): boolean {
  return useContext(SocketStatusContext);
}
