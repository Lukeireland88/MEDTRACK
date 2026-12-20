import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';

export default function RequireSignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pageBg = usePageBackgroundProps();

  if (loading) {
    return (
      <div className={`${pageBg.className} app-page flex items-center justify-center`} style={pageBg.style}>
        <div className="text-sm font-medium text-slate-500 animate-pulse">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
