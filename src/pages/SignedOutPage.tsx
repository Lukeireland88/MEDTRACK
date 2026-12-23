import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { LogOut, Pill } from 'lucide-react';
import AuthModal from '../components/AuthModal';
import Button from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';

export default function SignedOutPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const accountDeleted = Boolean(
    location.state &&
      typeof location.state === 'object' &&
      'accountDeleted' in location.state &&
      location.state.accountDeleted
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-medium text-slate-500">
        Loading…
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900">
      <header className="relative z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="My Meds Record home">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm"
              aria-hidden
            >
              <Pill className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <span className="text-xl font-bold tracking-tight">My Meds Record</span>
          </Link>
        </div>
      </header>

      <main className="relative isolate px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div
          className="absolute inset-x-0 top-0 -z-10 h-[28rem] bg-gradient-to-b from-brand-50 via-sky-50/70 to-white"
          aria-hidden
        />
        <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-brand-900/10 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <LogOut className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">You are signed out</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            {accountDeleted
              ? 'Your account and records have been deleted. You can create a new account if you want to use My Meds Record again.'
              : 'You have signed out of My Meds Record on this device. Your medication records stay private to your account. Sign in again when you want to continue.'}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Button onClick={() => setAuthModalOpen(true)} className="w-full py-3">
              Sign in
            </Button>
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to home
            </Link>
          </div>
        </div>
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode="signin"
      />
    </div>
  );
}
