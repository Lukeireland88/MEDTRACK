import { describe, expect, it } from 'vitest';
import {
  accountHasPasswordLogin,
  accountProviders,
  accountSignInSummary,
  accountUsesGoogle,
  accountUsesMicrosoft,
  emailsMatch,
} from './accountAuth';

describe('account auth helpers', () => {
  it('reads Google and email providers from identities and metadata', () => {
    expect(
      accountProviders({
        identities: [{ provider: 'google' }, { provider: 'email' }],
        app_metadata: { provider: 'google', providers: ['google', 'email'] },
      }).sort()
    ).toEqual(['email', 'google']);
  });

  it('treats a Google-only account as having no password login', () => {
    const user = {
      email: 'alex@example.com',
      identities: [{ provider: 'google' }],
      app_metadata: { provider: 'google', providers: ['google'] },
    };
    expect(accountUsesGoogle(user)).toBe(true);
    expect(accountHasPasswordLogin(user)).toBe(false);
    expect(accountSignInSummary(user)).toBe('Signed in as alex@example.com with Google.');
  });

  it('treats a Microsoft-only account as having no password login', () => {
    const user = {
      email: 'alex@example.com',
      identities: [{ provider: 'azure' }],
      app_metadata: { provider: 'azure', providers: ['azure'] },
    };
    expect(accountUsesMicrosoft(user)).toBe(true);
    expect(accountHasPasswordLogin(user)).toBe(false);
    expect(accountSignInSummary(user)).toBe('Signed in as alex@example.com with Microsoft.');
  });

  it('summarises an account that uses Google, Microsoft and a password', () => {
    const user = {
      email: 'alex@example.com',
      identities: [{ provider: 'google' }, { provider: 'azure' }, { provider: 'email' }],
      app_metadata: { provider: 'google', providers: ['google', 'azure', 'email'] },
    };
    expect(accountHasPasswordLogin(user)).toBe(true);
    expect(accountSignInSummary(user)).toBe(
      'Signed in as alex@example.com with Google, Microsoft and a password.'
    );
  });

  it('keeps password confirmation for email accounts, including missing provider metadata', () => {
    expect(
      accountHasPasswordLogin({
        email: 'alex@example.com',
        identities: [{ provider: 'email' }],
      })
    ).toBe(true);
    expect(accountHasPasswordLogin({ email: 'alex@example.com' })).toBe(true);
  });

  it('compares confirmation emails without caring about case or spaces', () => {
    expect(emailsMatch(' Alex@Example.com ', 'alex@example.com')).toBe(true);
    expect(emailsMatch('alex@example.com', 'other@example.com')).toBe(false);
  });
});
