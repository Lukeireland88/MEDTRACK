import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import TrackerPage from './pages/TrackerPage';
import HistoryReportPage from './pages/HistoryReportPage';
import SettingsPage from './pages/SettingsPage';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import SignedOutPage from './pages/SignedOutPage';
import MedicationFormPage from './pages/MedicationFormPage';
import ObservePickerPage from './pages/ObservePickerPage';
import LogSeizurePage from './pages/LogSeizurePage';
import AddNotePage from './pages/AddNotePage';
import { isSupabaseConfigured } from './lib/supabase';
import { useAuth } from './contexts/AuthContext';
import AuthCallbackBanner from './components/AuthCallbackBanner';
import EmailConfirmationScreen from './components/EmailConfirmationScreen';
import PasswordRecoveryScreen from './components/PasswordRecoveryScreen';
import AppBottomNav from './components/AppBottomNav';
import AppPageTransition from './components/AppPageTransition';
import { isAppShellPath } from './utils/appNav';
import { usePageSeo } from './hooks/usePageSeo';

export default function App() {
  const location = useLocation();
  const {
    user,
    emailConfirmation,
    passwordRecoveryPending,
    authCallbackNotice,
    dismissAuthCallbackNotice,
    dismissEmailConfirmation,
  } = useAuth();
  usePageSeo();

  const appShell =
    !emailConfirmation &&
    !passwordRecoveryPending &&
    (location.pathname === '/settings' ||
      location.pathname === '/history' ||
      (Boolean(user) && isAppShellPath(location.pathname)));

  useEffect(() => {
    document.documentElement.classList.toggle('app-shell-active', appShell);
    return () => document.documentElement.classList.remove('app-shell-active');
  }, [appShell]);

  if (emailConfirmation) {
    return (
      <EmailConfirmationScreen
        valid={emailConfirmation.valid}
        confirmationUrl={emailConfirmation.url}
        purpose={emailConfirmation.purpose}
        onContinue={emailConfirmation.valid ? undefined : dismissEmailConfirmation}
      />
    );
  }

  if (passwordRecoveryPending) {
    return <PasswordRecoveryScreen />;
  }

  return (
    <div className={appShell ? 'app-root-shell' : undefined}>
      {!isSupabaseConfigured && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 px-3 py-2 text-sm text-center">
          Supabase URL/key were not set at build time. Add{' '}
          <code className="font-mono text-xs">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</code> as GitHub Actions secrets and redeploy.
        </div>
      )}
      {authCallbackNotice && (
        <AuthCallbackBanner notice={authCallbackNotice} onDismiss={dismissAuthCallbackNotice} />
      )}
      <div className={appShell ? 'app-root-main' : undefined}>
        <AppPageTransition>
          <Routes>
            <Route path="/" element={<TrackerPage />} />
            <Route path="/add" element={<MedicationFormPage />} />
            <Route path="/medications/:medicationId/edit" element={<MedicationFormPage />} />
            <Route path="/observe" element={<ObservePickerPage />} />
            <Route path="/observe/seizure" element={<LogSeizurePage />} />
            <Route path="/observe/note" element={<AddNotePage />} />
            <Route path="/history" element={<HistoryReportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/signed-out" element={<SignedOutPage />} />
          </Routes>
        </AppPageTransition>
      </div>
      {user && isAppShellPath(location.pathname) && <AppBottomNav />}
    </div>
  );
}
