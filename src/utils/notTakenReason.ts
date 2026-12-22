export const NOT_TAKEN_PRESETS = [
  'Refused',
  'Asleep',
  'Nausea / unwell',
  'Away from home',
  'Out of stock',
  'Forgot',
  'Other',
] as const;

export type NotTakenPreset = (typeof NOT_TAKEN_PRESETS)[number];

export type ParsedNotTakenReason = {
  preset: NotTakenPreset | null;
  otherDetail: string;
};

export function parseNotTakenReason(reason: string | null | undefined): ParsedNotTakenReason {
  const value = reason?.trim() ?? '';
  if (!value) return { preset: null, otherDetail: '' };

  if (value === 'Other' || value.startsWith('Other:')) {
    return {
      preset: 'Other',
      otherDetail: value === 'Other' ? '' : value.slice('Other:'.length).trim(),
    };
  }

  const preset = NOT_TAKEN_PRESETS.find((item) => item === value);
  if (preset) return { preset, otherDetail: '' };

  return { preset: 'Other', otherDetail: value };
}

export function buildNotTakenReason(
  preset: NotTakenPreset | null,
  otherDetail: string
): string | null {
  if (!preset) return null;
  if (preset === 'Other') {
    const detail = otherDetail.trim();
    return detail.length > 0 ? `Other: ${detail}` : null;
  }
  return preset;
}
