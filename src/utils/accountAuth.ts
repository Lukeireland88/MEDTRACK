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

/** Providers attached to the signed-in account, such as `email`, `google` or `azure`. */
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

export function accountUsesMicrosoft(user: AccountAuthUser | null | undefined): boolean {
  return accountProviders(user).includes('azure');
}

function oauthSignInLabels(user: AccountAuthUser | null | undefined): string[] {
  const labels: string[] = [];
  if (accountUsesGoogle(user)) labels.push('Google');
  if (accountUsesMicrosoft(user)) labels.push('Microsoft');
  return labels;
}

function joinSignInMethods(methods: string[]): string {
  if (methods.length <= 1) return methods[0] ?? '';
  if (methods.length === 2) return `${methods[0]} and ${methods[1]}`;
  return `${methods.slice(0, -1).join(', ')} and ${methods[methods.length - 1]}`;
}

/**
 * True when the account can sign in with email and password.
 * Existing email accounts stay on the password path if provider metadata is missing.
 */
export function accountHasPasswordLogin(user: AccountAuthUser | null | undefined): boolean {
  const providers = accountProviders(user);
  if (providers.includes('email')) return true;
  if (providers.includes('google') || providers.includes('azure')) return false;
  return true;
}

export function emailsMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function accountSignInSummary(user: AccountAuthUser | null | undefined): string {
  const email = user?.email?.trim();
  const oauth = oauthSignInLabels(user);
  const password = accountHasPasswordLogin(user);
  const methods = password && oauth.length > 0 ? [...oauth, 'a password'] : oauth;
  const methodText = joinSignInMethods(methods);

  if (email && methodText) {
    return `Signed in as ${email} with ${methodText}.`;
  }
  if (email) {
    return `Signed in as ${email}.`;
  }
  if (methodText) return `Signed in with ${methodText}.`;
  return 'Signed in.';
}
