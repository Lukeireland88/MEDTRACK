import { useEffect, useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';

export type DeleteAccountConfirmation = {
  password?: string;
  confirmEmail?: string;
};

interface DeleteAccountModalProps {
  isOpen: boolean;
  email: string;
  requiresPassword: boolean;
  loading: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (confirmation: DeleteAccountConfirmation) => Promise<void>;
}

export default function DeleteAccountModal({
  isOpen,
  email,
  requiresPassword,
  loading,
  error,
  onClose,
  onConfirm,
}: DeleteAccountModalProps) {
  const [password, setPassword] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [understood, setUnderstood] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmEmail('');
      setUnderstood(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    if (loading) return;
    setPassword('');
    setConfirmEmail('');
    setUnderstood(false);
    onClose();
  };

  const confirmationReady = requiresPassword ? Boolean(password) : Boolean(confirmEmail.trim());
  const canSubmit = confirmationReady && understood && !loading;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Delete account"
      description="This permanently deletes your login and all medications, dose logs, notes and observations stored with this account. This cannot be undone."
      size="sm"
      brandAccent
      closeOnOverlayClick={!loading}
      closeOnEscape={!loading}
      role="alertdialog"
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit) return;
          void onConfirm(
            requiresPassword ? { password } : { confirmEmail: confirmEmail.trim() }
          );
        }}
      >
        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-semibold text-slate-900">{email}</span>.{' '}
            {requiresPassword
              ? 'Enter your password to confirm.'
              : 'Type that email address to confirm.'}
          </p>
          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">
              {error}
            </p>
          )}
          {requiresPassword ? (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="delete-account-password">
                Password
              </label>
              <div className="relative">
                <Lock size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="delete-account-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 focus:border-transparent focus:ring-2 focus:ring-brand-500"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  disabled={loading}
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="delete-account-email">
                Email
              </label>
              <div className="relative">
                <Mail size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="delete-account-email"
                  type="email"
                  value={confirmEmail}
                  onChange={(event) => setConfirmEmail(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 focus:border-transparent focus:ring-2 focus:ring-brand-500"
                  placeholder={email}
                  required
                  autoComplete="email"
                  disabled={loading}
                />
              </div>
            </div>
          )}
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
              disabled={loading}
            />
            <span>I understand this cannot be undone.</span>
          </label>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 bg-slate-50/80 p-4 sm:p-5">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!canSubmit}>
            {loading ? 'Deleting…' : 'Delete account'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
