import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';
import { useHealthConsent } from '../hooks/useHealthConsent';
import HealthConsentScreen from './HealthConsentScreen';

export default function RequireSignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pageBg = usePageBackgroundProps();
  const consent = useHealthConsent();

  if (loading || (user && !consent.ready)) {
    return (
      <div className={`${pageBg.className} app-page flex items-center justify-center`} style={pageBg.style}>
        <div className="text-sm font-medium text-slate-500 animate-pulse">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!consent.hasConsent) {
    return (
      <HealthConsentScreen
        onConsented={() => void consent.refresh()}
        loadError={consent.error}
      />
    );
  }

  return <>{children}</>;
}
