import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, ArrowLeft, Download, Hand, ListOrdered, Lock, LogOut, Paintbrush, Pill, Settings, Shield, Trash2 } from 'lucide-react';
import ManageTimeSlotsModal from '../components/ManageTimeSlotsModal';
import EndedCoursesModal from '../components/EndedCoursesModal';
import AllMedicationsModal from '../components/AllMedicationsModal';
import AuthModal from '../components/AuthModal';
import DeleteAccountModal from '../components/DeleteAccountModal';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { useToast } from '../contexts/ToastContext';
import { downloadAccountDataExport } from '../utils/exportAccountData';
import { accountHasPasswordLogin, accountSignInSummary } from '../utils/accountAuth';
import { SIGNED_OUT_PATH } from '../utils/appNav';
import type { DeleteAccountConfirmation } from '../components/DeleteAccountModal';
import { withdrawHealthConsent } from '../utils/healthConsent';
import { useHealthConsent } from '../hooks/useHealthConsent';
import {
  DEFAULT_BACKGROUND_COLOR,
  usePageBackgroundProps,
  usePreferences,
  type Handedness,
} from '../contexts/PreferencesContext';

const BACKGROUND_PRESETS = [
  { label: 'Default', value: DEFAULT_BACKGROUND_COLOR },
  { label: 'Sky', value: '#e0f2fe' },
  { label: 'Mint', value: '#dcfce7' },
  { label: 'Lavender', value: '#ede9fe' },
  { label: 'Blush', value: '#ffe4e6' },
  { label: 'Sand', value: '#fef3c7' },
] as const;

type AuthModalMode = 'signin' | 'updatePassword';

export default function SettingsPage() {
  const { user, deleteAccount, signOut } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const { showToast, showError } = useToast();
  const consent = useHealthConsent();
  const [withdrawing, setWithdrawing] = useState(false);
  const { handedness, setHandedness, backgroundColor, setBackgroundColor, resetBackgroundColor } =
    usePreferences();
  const pageBg = usePageBackgroundProps();
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [endedCoursesOpen, setEndedCoursesOpen] = useState(false);
  const [allMedsOpen, setAllMedsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const openSignIn = () => {
    setAuthModalMode('signin');
    setAuthModalOpen(true);
  };

  const openChangePassword = () => {
    setAuthModalMode('updatePassword');
    setAuthModalOpen(true);
  };

  const handleExport = async () => {
    if (!user) {
      openSignIn();
      return;
    }
    setExporting(true);
    try {
      await downloadAccountDataExport();
      showToast('Your data download has started.', 'success');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not export your data.');
    } finally {
      setExporting(false);
    }
  };

  const handleWithdrawConsent = async () => {
    if (!user) {
      openSignIn();
      return;
    }
    const ok = await confirm({
      title: 'Withdraw health information consent',
      message:
        'This stops My Meds Record storing new health information for this account and deletes the medication records, dose history, notes, measurements and observations already saved. Your login stays in place. Download a copy first if you want to keep one. This cannot be undone.',
      confirmLabel: 'Withdraw consent',
      tone: 'danger',
    });
    if (!ok) return;
    setWithdrawing(true);
    try {
      await withdrawHealthConsent(user.id);
      setAllMedsOpen(false);
      setEndedCoursesOpen(false);
      await consent.refresh();
      showToast('Health information consent withdrawn. Saved health records were deleted.', 'success');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not withdraw consent.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleDeleteAccount = async (confirmation: DeleteAccountConfirmation) => {
    setDeleteError('');
    setDeleting(true);
    try {
      const { error } = await deleteAccount(confirmation);
      if (error) {
        setDeleteError(error.message);
        return;
      }
      setDeleteOpen(false);
      showToast('Your account and records have been deleted.', 'success');
      navigate(SIGNED_OUT_PATH, { replace: true, state: { accountDeleted: true } });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  };

  const selectHandedness = (value: Handedness) => {
    setHandedness(value);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate(SIGNED_OUT_PATH, { replace: true });
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not sign out.');
    }
  };

  return (
    <div className="app-page app-shell-page" style={pageBg.style}>
      <div className="app-shell-column mx-auto flex h-full flex-col px-2 sm:px-4">
        <header className="shrink-0 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-6 sm:pt-6 lg:pb-3 lg:pt-3">
          <Link
            to="/"
            className={`app-page-link mb-3 items-center gap-2 text-sm font-semibold transition-colors ${
              user ? 'hidden lg:inline-flex' : 'inline-flex'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to tracker
          </Link>
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm sm:h-12 sm:w-12 lg:h-9 lg:w-9"
              aria-hidden
            >
              <Settings className="h-6 w-6 sm:h-7 sm:w-7 lg:h-5 lg:w-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h1 className="app-page-title text-2xl font-bold tracking-tight sm:text-3xl lg:text-2xl">Settings</h1>
              <p className="app-page-muted mt-1 text-sm">Configure how My Meds Record works for you.</p>
            </div>
          </div>
        </header>

        <div className="app-shell-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <ul className="space-y-3">
          <li>
            {user ? (
              <button
                type="button"
                onClick={openChangePassword}
                className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Lock className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Account</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {accountSignInSummary(user)}{' '}
                    {accountHasPasswordLogin(user)
                      ? 'Change the password for this account.'
                      : 'Set a password if you also want to sign in with email.'}
                  </p>
                  <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                    {accountHasPasswordLogin(user) ? 'Change password →' : 'Set a password →'}
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={openSignIn}
                className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Lock className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Account</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Sign in to manage your account and sync medications across devices.
                  </p>
                  <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                    Sign in →
                  </span>
                </div>
              </button>
            )}
          </li>
          <li>
            <div className="rounded-2xl surface-glass p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100/80 text-slate-700">
                  <Hand className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Handedness</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Put checkboxes and Log dose on your preferred side. Actions move to the other
                    side. Saved to your account when you are signed in.
                  </p>
                  <div
                    className="mt-3 grid grid-cols-2 gap-2"
                    role="radiogroup"
                    aria-label="Handedness"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={handedness === 'left'}
                      onClick={() => selectHandedness('left')}
                      className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                        handedness === 'left'
                          ? 'border-brand-600 bg-brand-50 text-brand-900 ring-1 ring-brand-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Left-handed
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        Controls on left
                      </span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={handedness === 'right'}
                      onClick={() => selectHandedness('right')}
                      className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                        handedness === 'right'
                          ? 'border-brand-600 bg-brand-50 text-brand-900 ring-1 ring-brand-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Right-handed
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        Controls on right
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </li>
          <li>
            <div className="rounded-2xl surface-glass p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100/80 text-slate-700">
                  <Paintbrush className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Background colour</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Choose a page background. Primary buttons (Add, Save, Log dose) follow this colour.
                    Saved to your account when you are signed in, so it follows you across devices.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                      <span
                        className="relative h-9 w-9 overflow-hidden rounded-lg border border-slate-200 shadow-sm"
                        style={{ backgroundColor }}
                        aria-hidden
                      >
                        <input
                          type="color"
                          value={backgroundColor}
                          onChange={(e) => setBackgroundColor(e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          aria-label="Pick background colour"
                        />
                      </span>
                      Custom
                    </label>
                    <span className="font-mono text-xs text-slate-500">{backgroundColor}</span>
                    {backgroundColor !== DEFAULT_BACKGROUND_COLOR && (
                      <button
                        type="button"
                        onClick={resetBackgroundColor}
                        className="text-sm font-semibold text-brand-700 hover:text-brand-900"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2" role="list" aria-label="Colour presets">
                    {BACKGROUND_PRESETS.map((preset) => {
                      const selected = backgroundColor === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          title={preset.label}
                          aria-label={preset.label}
                          aria-pressed={selected}
                          onClick={() => setBackgroundColor(preset.value)}
                          className={`h-8 w-8 rounded-full border-2 shadow-sm transition-transform hover:scale-105 ${
                            selected ? 'border-slate-900 ring-2 ring-brand-500 ring-offset-1' : 'border-white'
                          }`}
                          style={{ backgroundColor: preset.value }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </li>
          <li>
            <button
              type="button"
              onClick={() => (user ? setSessionsOpen(true) : openSignIn())}
              className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <ListOrdered className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900">Sessions</div>
                <p className="mt-0.5 text-sm text-slate-600">
                  Name and order day tabs (Morning, Lunch, Evening, …), set which tab opens first by time of day, and
                  add or remove sessions.
                </p>
                <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                  {user ? 'Manage sessions →' : 'Sign in to manage →'}
                </span>
              </div>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openSignIn();
                  return;
                }
                if (!consent.hasConsent) return;
                setAllMedsOpen(true);
              }}
              className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Pill className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900">All medications</div>
                <p className="mt-0.5 text-sm text-slate-600">
                  Browse and edit your full medication list.
                </p>
                <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                  {!user
                    ? 'Sign in to browse →'
                    : consent.hasConsent
                      ? 'Browse / edit →'
                      : 'Confirm health information consent first'}
                </span>
              </div>
            </button>
          </li>
          {user ? (
            <li>
              <button
                type="button"
                onClick={() => {
                  if (!consent.hasConsent) return;
                  setEndedCoursesOpen(true);
                }}
                className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Archive className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Ended courses</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Restart rescue meds or past antibiotic courses, or edit medications that are past their end date.
                  </p>
                  <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                    {consent.hasConsent ? 'Open ended courses →' : 'Confirm health information consent first'}
                  </span>
                </div>
              </button>
            </li>
          ) : (
            <li>
              <button
                type="button"
                onClick={openSignIn}
                className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 text-left text-sm text-slate-600 hover:bg-slate-100/80"
              >
                Sign in to manage ended courses.
              </button>
            </li>
          )}
          <li>
            <div className="rounded-2xl surface-glass p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100/80 text-slate-700">
                  <Shield className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Your data</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Download a copy of your records, read how they are stored, withdraw health
                    information consent, or permanently delete your account.
                  </p>
                  {user && (
                    <p className="mt-2 text-sm text-slate-600">
                      {consent.hasConsent
                        ? 'Health information consent is currently given for this account.'
                        : 'Health information consent is not currently given for this account.'}
                    </p>
                  )}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <button
                      type="button"
                      onClick={() => void handleExport()}
                      disabled={exporting}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" aria-hidden />
                      {exporting ? 'Preparing…' : user ? 'Download all my data' : 'Sign in to download'}
                    </button>
                    <Link
                      to="/privacy"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Privacy
                    </Link>
                    <Link
                      to="/terms"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Terms
                    </Link>
                    {user && consent.hasConsent && (
                      <button
                        type="button"
                        onClick={() => void handleWithdrawConsent()}
                        disabled={withdrawing}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        {withdrawing ? 'Withdrawing…' : 'Withdraw consent'}
                      </button>
                    )}
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteOpen(true);
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                        Delete account
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </li>
          {user && (
            <li>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-start gap-4 rounded-2xl surface-glass-interactive p-4 text-left"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <LogOut className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">Sign out</div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Sign out of My Meds Record on this device.
                  </p>
                  <span className="mt-2 inline-block text-sm font-semibold text-brand-700">
                    Sign out →
                  </span>
                </div>
              </button>
            </li>
          )}
        </ul>
        </div>
      </div>

      <ManageTimeSlotsModal
        isOpen={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        onSaved={() => {
          /* Tracker reloads slot list on next visit; optional: could broadcast a custom event */
        }}
      />
      <EndedCoursesModal
        isOpen={endedCoursesOpen && consent.hasConsent}
        onClose={() => setEndedCoursesOpen(false)}
      />
      <AllMedicationsModal
        isOpen={allMedsOpen && consent.hasConsent}
        onClose={() => setAllMedsOpen(false)}
        signedIn={Boolean(user)}
        onRequireSignIn={openSignIn}
      />
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
      />
      {user?.email && (
        <DeleteAccountModal
          isOpen={deleteOpen}
          email={user.email}
          requiresPassword={accountHasPasswordLogin(user)}
          loading={deleting}
          error={deleteError}
          onClose={() => setDeleteOpen(false)}
          onConfirm={handleDeleteAccount}
        />
      )}
    </div>
  );
}
