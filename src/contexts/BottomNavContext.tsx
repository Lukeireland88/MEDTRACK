import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type BottomNavAction = 'add' | 'observe' | null;

interface BottomNavContextValue {
  action: BottomNavAction;
  setAction: (action: BottomNavAction) => void;
}

const BottomNavContext = createContext<BottomNavContextValue | null>(null);

export function BottomNavProvider({ children }: { children: ReactNode }) {
  const [action, setAction] = useState<BottomNavAction>(null);
  const value = useMemo(() => ({ action, setAction }), [action]);
  return <BottomNavContext.Provider value={value}>{children}</BottomNavContext.Provider>;
}

export function useBottomNav(): BottomNavContextValue {
  const ctx = useContext(BottomNavContext);
  if (!ctx) {
    throw new Error('useBottomNav must be used within BottomNavProvider');
  }
  return ctx;
}
