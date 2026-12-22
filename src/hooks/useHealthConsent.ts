import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  hasActiveHealthConsent,
  syncHealthConsentFromMetadata,
} from '../utils/healthConsent';

export function useHealthConsent() {
  const { user, loading: authLoading } = useAuth();
  const [ready, setReady] = useState(false);
  const [hasConsent, setHasConsent] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!user) {
      setHasConsent(false);
      setReady(true);
      setError('');
      return;
    }
    setReady(false);
    try {
      const row = await syncHealthConsentFromMetadata(user);
      setHasConsent(hasActiveHealthConsent(row));
      setError('');
    } catch (err) {
      setHasConsent(false);
      setError(err instanceof Error ? err.message : 'Could not check consent.');
    } finally {
      setReady(true);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void refresh();
  }, [authLoading, refresh]);

  return { ready: !authLoading && ready, hasConsent, error, refresh };
}
