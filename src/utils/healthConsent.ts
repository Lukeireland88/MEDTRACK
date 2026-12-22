import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

/** Matches the Privacy Policy date shown when this consent wording was introduced. */
export const HEALTH_CONSENT_VERSION = '2026-12-22';

export const HEALTH_CONSENT_LABEL =
  'I explicitly consent to My Meds Record processing the health information I choose to enter — including medications, dose history, notes, measurements and observations — so the app can keep my personal medication and health record.';

export type HealthConsentRow = {
  user_id: string;
  consented_at: string;
  withdrawn_at: string | null;
  policy_version: string;
};

export function hasActiveHealthConsent(row: Pick<HealthConsentRow, 'withdrawn_at'> | null): boolean {
  return Boolean(row && !row.withdrawn_at);
}

export function consentFromUserMetadata(user: User | null): {
  consentedAt: string;
  policyVersion: string;
} | null {
  const consentedAt = user?.user_metadata?.health_consent_at;
  const policyVersion = user?.user_metadata?.health_consent_version;
  const withdrawnAt = user?.user_metadata?.health_consent_withdrawn_at;
  if (typeof consentedAt !== 'string' || !consentedAt) return null;
  if (typeof withdrawnAt === 'string' && withdrawnAt) return null;
  return {
    consentedAt,
    policyVersion: typeof policyVersion === 'string' && policyVersion ? policyVersion : HEALTH_CONSENT_VERSION,
  };
}

export async function fetchHealthConsent(userId: string): Promise<HealthConsentRow | null> {
  const { data, error } = await supabase
    .from('health_data_consent')
    .select('user_id, consented_at, withdrawn_at, policy_version')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as HealthConsentRow | null) ?? null;
}

export async function recordHealthConsent(userId: string, consentedAt = new Date().toISOString()) {
  const { error } = await supabase.from('health_data_consent').upsert(
    {
      user_id: userId,
      consented_at: consentedAt,
      withdrawn_at: null,
      policy_version: HEALTH_CONSENT_VERSION,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;

  const { error: metaError } = await supabase.auth.updateUser({
    data: {
      health_consent_at: consentedAt,
      health_consent_version: HEALTH_CONSENT_VERSION,
      health_consent_withdrawn_at: null,
    },
  });
  if (metaError) throw metaError;
}

export async function syncHealthConsentFromMetadata(user: User): Promise<HealthConsentRow | null> {
  const existing = await fetchHealthConsent(user.id);
  if (existing) return existing;

  const fromMeta = consentFromUserMetadata(user);
  if (!fromMeta) return null;

  await recordHealthConsent(user.id, fromMeta.consentedAt);
  return fetchHealthConsent(user.id);
}

export async function withdrawHealthConsent(userId: string) {
  const withdrawnAt = new Date().toISOString();
  const existing = await fetchHealthConsent(userId);

  const { error: medsError } = await supabase.from('medications').delete().eq('user_id', userId);
  if (medsError) throw medsError;

  const { error: symptomsError } = await supabase.from('symptom_events').delete().eq('user_id', userId);
  if (symptomsError) throw symptomsError;

  const { error: timelineError } = await supabase.from('timeline_events').delete().eq('user_id', userId);
  if (timelineError) throw timelineError;

  if (existing) {
    const { error } = await supabase
      .from('health_data_consent')
      .update({ withdrawn_at: withdrawnAt, updated_at: withdrawnAt })
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('health_data_consent').insert({
      user_id: userId,
      consented_at: withdrawnAt,
      withdrawn_at: withdrawnAt,
      policy_version: HEALTH_CONSENT_VERSION,
      updated_at: withdrawnAt,
    });
    if (error) throw error;
  }

  const { error: metaError } = await supabase.auth.updateUser({
    data: {
      health_consent_withdrawn_at: withdrawnAt,
    },
  });
  if (metaError) throw metaError;
}
