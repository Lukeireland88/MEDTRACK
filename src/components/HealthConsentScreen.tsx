import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';
import { HEALTH_CONSENT_LABEL, recordHealthConsent } from '../utils/healthConsent';
import Button from './ui/Button';
import { SIGNED_OUT_PATH } from '../utils/appNav';

export default function HealthConsentScreen({
  onConsented,
  loadError,
}: {
  onConsented: () => void;
  loadError?: string;
}) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const pageBg = usePageBackgroundProps();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSignOut = async () => {
    await signOut();
    navigate(SIGNED_OUT_PATH, { replace: true });
  };

  const handleContinue = async () => {
    if (!user || !checked) return;
    setSaving(true);
    setError('');
    try {
      await recordHealthConsent(user.id);
      onConsented();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save consent. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`${pageBg.className} app-page`} style={pageBg.style}>
      <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center px-4 py-10">
        <div className="rounded-2xl surface-glass p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <Shield className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Health information consent</h1>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                My Meds Record needs your explicit consent before it stores the health information
                you choose to enter.
              </p>
            </div>
          </div>

          <label className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-700">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
            />
            <span>{HEALTH_CONSENT_LABEL}</span>
          </label>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            Read the{' '}
            <Link to="/privacy" className="font-semibold text-brand-700 hover:text-brand-900">
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link to="/terms" className="font-semibold text-brand-700 hover:text-brand-900">
              Terms of Use
            </Link>
            . You can withdraw this consent later in Settings.
          </p>

          {(error || loadError) && (
            <p className="mt-3 text-sm text-rose-700" role="alert">
              {error || loadError}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={() => void handleContinue()}
              disabled={!checked || saving}
              className="flex-1 py-3"
            >
              {saving ? 'Saving…' : 'Continue'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleSignOut()}
              className="flex-1 py-3"
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
