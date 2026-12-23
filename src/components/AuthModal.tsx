import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { accountHasPasswordLogin } from '../utils/accountAuth';
import GoogleMark from './GoogleMark';
import MicrosoftMark from './MicrosoftMark';
import { useToast } from '../contexts/ToastContext';
import {
  MIN_PASSWORD_LENGTH,
  PASSWORD_LENGTH_ERROR,
  PASSWORD_LENGTH_HINT,
  passwordMeetsMinimumLength,
} from '../utils/passwordPolicy';
import {
  HEALTH_CONSENT_LABEL,
  HEALTH_CONSENT_VERSION,
  recordHealthConsent,
} from '../utils/healthConsent';
import { SIGNED_OUT_PATH } from '../utils/appNav';
import Modal from './ui/Modal';
import Button from './ui/Button';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Open on create-account, sign-in, forgot, or set-new-password. */
  initialMode?: AuthMode;
  /** Prevent switching away from initialMode (used for recovery flow). */
  lockMode?: boolean;
}

type AuthMode = 'signin' | 'signup' | 'forgot' | 'updatePassword';

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'signin',
  lockMode = false,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [healthConsent, setHealthConsent] = useState(false);
  const { user, signIn, signInWithGoogle, signInWithMicrosoft, signUp, resetPassword, updatePassword, changePassword, signOut } =
    useAuth();
  const navigate = useNavigate();
  const { showToast, showError } = useToast();
  const hasPasswordLogin = accountHasPasswordLogin(user);
  const requireCurrentPassword = mode === 'updatePassword' && !lockMode && hasPasswordLogin;
  const showSocialSignIn = mode === 'signin' || mode === 'signup';

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError('');
    setInfo('');
    setPassword('');
    setCurrentPassword('');
    setConfirmPassword('');
    setHealthConsent(false);
  }, [isOpen, initialMode]);

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setCurrentPassword('');
    setConfirmPassword('');
    setHealthConsent(false);
    setError('');
    setInfo('');
  };

  const handleClose = async () => {
    if (lockMode) {
      await signOut();
      resetForm();
      setMode(initialMode);
      navigate(SIGNED_OUT_PATH, { replace: true });
      return;
    }
    onClose();
    resetForm();
    setMode(initialMode);
  };

  const switchMode = (next: AuthMode) => {
    if (lockMode) return;
    setMode(next);
    setError('');
    setInfo('');
    setPassword('');
    setCurrentPassword('');
    setConfirmPassword('');
    setHealthConsent(false);
  };

  const titleForMode = (): string => {
    switch (mode) {
      case 'signup':
        return 'Create account';
      case 'forgot':
        return 'Reset password';
      case 'updatePassword':
        return lockMode ? 'Choose a new password' : hasPasswordLogin ? 'Change password' : 'Set a password';
      default:
        return 'Sign in';
    }
  };

  const descriptionForMode = (): string => {
    switch (mode) {
      case 'signup':
        return 'Continue with Google or Microsoft, or create an account with your email. Each account keeps its own medications and logs private.';
      case 'forgot':
        return 'Enter your email and we will send a link to reset your password.';
      case 'updatePassword':
        return lockMode
          ? 'Enter a new password for your My Meds Record account. Closing this window signs you out — the reset link does not leave you signed in.'
          : hasPasswordLogin
            ? 'Confirm your current password, then choose a new one. You will stay signed in after it is saved.'
            : 'Choose a password if you also want to sign in with email. You can keep using Google or Microsoft either way.';
      default:
        return 'Continue with Google or Microsoft, or sign in with email. Your medications stay private to your account.';
    }
  };

  const submitLabel = (): string => {
    if (loading) return 'Loading…';
    switch (mode) {
      case 'signup':
        return 'Create account';
      case 'forgot':
        return 'Send reset link';
      case 'updatePassword':
        return hasPasswordLogin || lockMode ? 'Save new password' : 'Save password';
      default:
        return 'Sign in';
    }
  };

  const handleSocialSignIn = async (
    startSignIn: () => Promise<{ error: { message: string } | null }>,
    fallbackMessage: string
  ) => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const { error: authError } = await startSignIn();
      if (authError) {
        const message = authError.message || fallbackMessage;
        setError(message);
        showError(message);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : fallbackMessage;
      setError(message);
      showError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const trimmed = email.trim();
        if (!trimmed) {
          setError('Enter your email address');
          return;
        }
        const { error: authError } = await resetPassword(trimmed);
        if (authError) {
          const message = authError.message || 'Could not send reset email';
          setError(message);
          showError(message);
          return;
        }
        const successMsg =
          'If an account exists for that email, a reset link is on its way. Check spam if it does not arrive within a few minutes.';
        setInfo(successMsg);
        showToast(successMsg, 'success');
        return;
      }

      if (mode !== 'signin' && !passwordMeetsMinimumLength(password)) {
        setError(PASSWORD_LENGTH_ERROR);
        return;
      }

      if (mode === 'updatePassword') {
        if (requireCurrentPassword && !currentPassword) {
          setError('Enter your current password');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match');
          return;
        }
        if (requireCurrentPassword && currentPassword === password) {
          setError('New password must be different from your current password');
          return;
        }
        const { error: authError } = requireCurrentPassword
          ? await changePassword(currentPassword, password)
          : await updatePassword(password);
        if (authError) {
          const message = authError.message || 'Could not update password';
          setError(message);
          showError(message);
          return;
        }
        showToast(
          lockMode ? 'Password updated. You are signed in.' : 'Password updated.',
          'success'
        );
        onClose();
        resetForm();
        return;
      }

      if (mode === 'signin') {
        const { error: authError } = await signIn(email, password);
        if (authError) {
          setError(authError.message);
          return;
        }
        await handleClose();
        return;
      }

      // signup
      if (!healthConsent) {
        setError('Tick the health information consent box to create an account.');
        return;
      }
      const healthConsentAt = new Date().toISOString();
      const { error: authError, session, user } = await signUp(email, password, {
        healthConsentAt,
        healthConsentVersion: HEALTH_CONSENT_VERSION,
      });
      if (authError) {
        setError(authError.message);
        return;
      }

      if (session && user) {
        try {
          await recordHealthConsent(user.id, healthConsentAt);
        } catch (consentError) {
          const message =
            consentError instanceof Error
              ? consentError.message
              : 'Account created, but consent could not be saved. Please try again after signing in.';
          setError(message);
          showError(message);
        }
        await handleClose();
        return;
      }

      const alreadyRegistered =
        user && Array.isArray((user as { identities?: unknown[] }).identities)
          ? ((user as { identities: unknown[] }).identities).length === 0
          : false;

      if (alreadyRegistered) {
        setError('An account with this email already exists. Try signing in instead.');
        setMode('signin');
        return;
      }

      setInfo(
        'Check your email for a confirmation link. After you confirm, you can sign in here. Check spam if it does not arrive within a few minutes.'
      );
      setMode('signin');
      setPassword('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      setError(message);
      showError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      brandAccent
      closeOnOverlayClick={false}
      title={titleForMode()}
      description={descriptionForMode()}
    >
      <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
        <div className="p-4 sm:p-5 space-y-4">
          {showSocialSignIn && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => void handleSocialSignIn(signInWithGoogle, 'Could not start Google sign-in')}
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <GoogleMark />
                Continue with Google
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleSocialSignIn(signInWithMicrosoft, 'Could not start Microsoft sign-in')
                }
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <MicrosoftMark />
                Continue with Microsoft
              </button>
              {mode === 'signup' && (
                <p className="text-sm leading-6 text-slate-600">
                  If this is your first time, you will be asked to confirm health information consent
                  after signing in. Please read the{' '}
                  <Link
                    to="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Terms of Use
                  </Link>
                  .
                </p>
              )}
              <div className="flex items-center gap-3" aria-hidden>
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">or</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
          )}
          {error && (
            <div
              className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2"
              role="alert"
            >
              <AlertCircle size={20} className="text-rose-600 mt-0.5 flex-shrink-0" aria-hidden />
              <p className="text-sm text-rose-800">{error}</p>
            </div>
          )}
          {info && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3" role="status">
              <p className="text-sm text-emerald-800">{info}</p>
            </div>
          )}

          {mode !== 'updatePassword' && (
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-2">
                Email
              </label>
              <div className="relative">
                <Mail size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  aria-invalid={Boolean(error)}
                />
              </div>
            </div>
          )}

          {requireCurrentPassword && (
            <div>
              <label htmlFor="auth-current-password" className="block text-sm font-medium text-slate-700 mb-2">
                Current password
              </label>
              <div className="relative">
                <Lock size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="auth-current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-2">
                {mode === 'updatePassword' ? 'New password' : 'Password'}
              </label>
              <div className="relative">
                <Lock size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  placeholder="••••••••"
                  required
                  minLength={mode === 'signin' ? undefined : MIN_PASSWORD_LENGTH}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
              </div>
              {mode !== 'signin' && (
                <p className="mt-1 text-xs text-slate-500">{PASSWORD_LENGTH_HINT}</p>
              )}
            </div>
          )}

          {mode === 'updatePassword' && (
            <div>
              <label htmlFor="auth-confirm-password" className="block text-sm font-medium text-slate-700 mb-2">
                Confirm new password
              </label>
              <div className="relative">
                <Lock size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="auth-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  placeholder="••••••••"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                />
              </div>
            </div>
          )}

          {mode === 'signin' && (
            <p className="text-right text-sm">
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="font-semibold text-brand-700 hover:text-brand-900"
              >
                Forgot password?
              </button>
            </p>
          )}

          {!lockMode && (
            <p className="text-center text-sm text-slate-600">
              {mode === 'signin' && (
                <>
                  Need an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Create an account
                  </button>
                </>
              )}
              {mode === 'signup' && (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Sign in
                  </button>
                </>
              )}
              {mode === 'forgot' && (
                <>
                  Remembered it?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          )}

          {mode === 'signup' && (
            <div className="space-y-3">
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                <input
                  type="checkbox"
                  checked={healthConsent}
                  onChange={(e) => setHealthConsent(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
                />
                <span>{HEALTH_CONSENT_LABEL}</span>
              </label>
              <p className="text-sm leading-6 text-slate-600">
                Please read the{' '}
                <Link
                  to="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand-700 hover:text-brand-900"
                >
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link
                  to="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand-700 hover:text-brand-900"
                >
                  Terms of Use
                </Link>
                . You can withdraw health information consent later in Settings.
              </p>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 p-4 sm:p-5 bg-slate-50/80">
          {lockMode ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => void handleClose()} disabled={loading} className="w-full sm:w-auto py-3">
                Cancel and sign out
              </Button>
              <Button type="submit" disabled={loading} className="w-full sm:w-auto py-3">
                {submitLabel()}
              </Button>
            </div>
          ) : (
            <Button
              type="submit"
              disabled={loading || (mode === 'signup' && !healthConsent)}
              className="w-full py-3"
            >
              {submitLabel()}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
