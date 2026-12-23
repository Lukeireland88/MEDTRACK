import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { accountHasPasswordLogin, emailsMatch } from '../utils/accountAuth';
import { clearLocalAccountData, requestDeleteOwnAccount } from '../utils/accountDeletion';
import {
  type AuthCallbackNotice,
  type CapturedEmailConfirmation,
  captureInitialAuthLocation,
  getCapturedAuthLocation,
  initialPasswordRecoveryPending,
  noticeForAuthCallback,
  parseAuthCallbackParams,
  parseCapturedEmailConfirmation,
  persistPasswordRecoveryPending,
  stripAuthCallbackFromAddressBar,
} from '../utils/authCallback';

function authRedirectTo(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}${import.meta.env.BASE_URL}`.replace(/\/?$/, '/');
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  /** True after user opens a password-reset email link until they set a new password. */
  passwordRecoveryPending: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<{ error: { message: string } | null }>;
  signInWithMicrosoft: () => Promise<{ error: { message: string } | null }>;
  signUp: (
    email: string,
    password: string,
    consent?: { healthConsentAt: string; healthConsentVersion: string }
  ) => Promise<{ error: any; session: Session | null; user: User | null }>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (password: string) => Promise<{ error: any }>;
  /** Re-authenticates with the current password, then sets a new one. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ error: any }>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  deleteAccount: (confirmation: {
    password?: string;
    confirmEmail?: string;
  }) => Promise<{ error: { message: string } | null }>;
  emailConfirmation: CapturedEmailConfirmation | null;
  authCallbackNotice: AuthCallbackNotice | null;
  dismissAuthCallbackNotice: () => void;
  dismissEmailConfirmation: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecoveryPending, setPasswordRecoveryPending] = useState(initialPasswordRecoveryPending);
  const [emailConfirmation, setEmailConfirmation] = useState<CapturedEmailConfirmation | null>(
    () => {
      const captured = captureInitialAuthLocation();
      const parsed = parseCapturedEmailConfirmation(captured?.search ?? '');
      return parsed.present ? parsed : null;
    }
  );
  const [authCallbackNotice, setAuthCallbackNotice] = useState<AuthCallbackNotice | null>(null);

  useEffect(() => {
    const inspectAuthCallback = () => {
      const captured = getCapturedAuthLocation();
      const confirmation = parseCapturedEmailConfirmation(captured?.search ?? '');
      // Nested confirmation_url query values can leave type=signup in the address.
      const inspection = parseAuthCallbackParams(
        captured?.hash ?? '',
        confirmation.present ? '' : (captured?.search ?? '')
      );
      if (!confirmation.present) {
        const notice = noticeForAuthCallback(inspection);
        if (notice) setAuthCallbackNotice(notice);
      }
      stripAuthCallbackFromAddressBar();
    };

    if (!isSupabaseConfigured) {
      inspectAuthCallback();
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      inspectAuthCallback();
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') {
        persistPasswordRecoveryPending(true);
        setPasswordRecoveryPending(true);
      }
      if (event === 'SIGNED_OUT') {
        persistPasswordRecoveryPending(false);
        setPasswordRecoveryPending(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signInWithOAuthProvider = async (
    provider: 'google' | 'azure',
    extra?: { scopes?: string }
  ) => {
    if (!isSupabaseConfigured) {
      return { error: { message: 'Sign-in is not configured.' } };
    }
    const redirectTo = authRedirectTo();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        ...(redirectTo ? { redirectTo } : {}),
        ...(extra?.scopes ? { scopes: extra.scopes } : {}),
        queryParams: { prompt: 'select_account' },
      },
    });
    return { error };
  };

  const signInWithGoogle = async () => signInWithOAuthProvider('google');

  const signInWithMicrosoft = async () => signInWithOAuthProvider('azure', { scopes: 'email' });

  const signUp = async (
    email: string,
    password: string,
    consent?: { healthConsentAt: string; healthConsentVersion: string }
  ) => {
    const redirectTo = authRedirectTo();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
        data: consent
          ? {
              health_consent_at: consent.healthConsentAt,
              health_consent_version: consent.healthConsentVersion,
            }
          : undefined,
      },
    });
    return { error, session: data.session ?? null, user: data.user ?? null };
  };

  const resetPassword = async (email: string) => {
    const redirectTo = authRedirectTo();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      ...(redirectTo ? { redirectTo } : {}),
    });
    return { error };
  };

  const refreshUser = async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) setUser(data.user);
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) {
      persistPasswordRecoveryPending(false);
      setPasswordRecoveryPending(false);
      await refreshUser();
    }
    return { error };
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const email = user?.email;
    if (!email) {
      return { error: { message: 'You must be signed in to change your password.' } };
    }
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      return { error: { message: 'Current password is incorrect.' } };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) await refreshUser();
    return { error };
  };

  const clearPasswordRecovery = () => {
    persistPasswordRecoveryPending(false);
    setPasswordRecoveryPending(false);
  };

  const signOut = async () => {
    persistPasswordRecoveryPending(false);
    setPasswordRecoveryPending(false);
    await supabase.auth.signOut();
  };

  const deleteAccount = async (confirmation: { password?: string; confirmEmail?: string }) => {
    const email = user?.email;
    const userId = user?.id;
    if (!user || !email) {
      return { error: { message: 'You must be signed in to delete your account.' } };
    }
    if (accountHasPasswordLogin(user)) {
      const password = confirmation.password ?? '';
      if (!password) {
        return { error: { message: 'Enter your current password.' } };
      }
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (verifyError) {
        return { error: { message: 'Current password is incorrect.' } };
      }
    } else if (!emailsMatch(confirmation.confirmEmail ?? '', email)) {
      return { error: { message: 'Type the email address for this account to confirm.' } };
    }
    const { error } = await requestDeleteOwnAccount({
      rpc: (fn) => supabase.rpc(fn),
    });
    if (error) {
      return { error: { message: error.message || 'Could not delete account.' } };
    }
    clearLocalAccountData(userId);
    persistPasswordRecoveryPending(false);
    setPasswordRecoveryPending(false);
    setUser(null);
    setSession(null);
    await supabase.auth.signOut({ scope: 'local' });
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        passwordRecoveryPending,
        signIn,
        signInWithGoogle,
        signInWithMicrosoft,
        signUp,
        resetPassword,
        updatePassword,
        changePassword,
        clearPasswordRecovery,
        signOut,
        deleteAccount,
        emailConfirmation,
        authCallbackNotice,
        dismissAuthCallbackNotice: () => setAuthCallbackNotice(null),
        dismissEmailConfirmation: () => setEmailConfirmation(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
