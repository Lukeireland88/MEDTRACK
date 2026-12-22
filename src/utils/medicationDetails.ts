/** Display line for optional strength and prescribed dose. Does not alter stored name or notes. */
export function medicationStrengthDoseLabel(med: {
  strength?: string | null;
  prescribed_dose?: string | null;
}): string | null {
  const parts = [med.strength, med.prescribed_dose]
    .map((value) => value?.trim() ?? '')
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function optionalMedicationText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed ? trimmed : null;
}
