import { describe, expect, it } from 'vitest';
import {
  HEALTH_CONSENT_LABEL,
  consentFromUserMetadata,
  hasActiveHealthConsent,
} from './healthConsent';

describe('health consent helpers', () => {
  it('treats a row as active only when consent has not been withdrawn', () => {
    expect(hasActiveHealthConsent({ withdrawn_at: null })).toBe(true);
    expect(hasActiveHealthConsent({ withdrawn_at: '2026-12-22T12:00:00.000Z' })).toBe(false);
    expect(hasActiveHealthConsent(null)).toBe(false);
  });

  it('reads signup metadata only when consent was given and not withdrawn', () => {
    expect(
      consentFromUserMetadata({
        user_metadata: {
          health_consent_at: '2026-12-22T11:00:00.000Z',
          health_consent_version: '2026-12-22',
        },
      } as never)
    ).toEqual({
      consentedAt: '2026-12-22T11:00:00.000Z',
      policyVersion: '2026-12-22',
    });

    expect(
      consentFromUserMetadata({
        user_metadata: {
          health_consent_at: '2026-12-22T11:00:00.000Z',
          health_consent_withdrawn_at: '2026-12-22T12:00:00.000Z',
        },
      } as never)
    ).toBeNull();
  });

  it('describes the health information and the purpose of processing', () => {
    expect(HEALTH_CONSENT_LABEL).toMatch(/health information/i);
    expect(HEALTH_CONSENT_LABEL).toMatch(/medications, dose history, notes, measurements and observations/i);
    expect(HEALTH_CONSENT_LABEL).toMatch(/personal medication and health record/i);
  });
});
