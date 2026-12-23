export type AccountAuthUser = {
  email?: string | null;
  identities?: Array<{ provider?: string | null } | null> | null;
  app_metadata?: {
    provider?: unknown;
    providers?: unknown;
  } | null;
};

function addProvider(target: Set<string>, value: unknown) {
  if (typeof value === 'string' && value.trim()) {
    target.add(value.trim().toLowerCase());
  }
}

/** Providers attached to the signed-in account, such as `email` or `google`. */
export function accountProviders(user: AccountAuthUser | null | undefined): string[] {
  const found = new Set<string>();
  for (const identity of user?.identities ?? []) {
    addProvider(found, identity?.provider);
  }
  addProvider(found, user?.app_metadata?.provider);
  const listed = user?.app_metadata?.providers;
  if (Array.isArray(listed)) {
    for (const provider of listed) addProvider(found, provider);
  }
  return [...found];
}

export function accountUsesGoogle(user: AccountAuthUser | null | undefined): boolean {
  return accountProviders(user).includes('google');
}

/**
 * True when the account can sign in with email and password.
 * Existing email accounts stay on the password path if provider metadata is missing.
 */
export function accountHasPasswordLogin(user: AccountAuthUser | null | undefined): boolean {
  const providers = accountProviders(user);
  if (providers.includes('email')) return true;
  if (providers.includes('google')) return false;
  return true;
}

export function emailsMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function accountSignInSummary(user: AccountAuthUser | null | undefined): string {
  const email = user?.email?.trim();
  const google = accountUsesGoogle(user);
  const password = accountHasPasswordLogin(user);
  if (email && google && password) {
    return `Signed in as ${email} with Google and a password.`;
  }
  if (email && google) {
    return `Signed in as ${email} with Google.`;
  }
  if (email) {
    return `Signed in as ${email}.`;
  }
  if (google) return 'Signed in with Google.';
  return 'Signed in.';
}
