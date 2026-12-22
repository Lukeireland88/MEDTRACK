import { describe, expect, it } from 'vitest';
import { medicationStrengthDoseLabel, optionalMedicationText } from './medicationDetails';

describe('medicationStrengthDoseLabel', () => {
  it('joins strength and prescribed dose when both are present', () => {
    expect(
      medicationStrengthDoseLabel({ strength: '10 mg', prescribed_dose: '1 tablet' })
    ).toBe('10 mg · 1 tablet');
  });

  it('returns only the filled field and ignores blanks', () => {
    expect(medicationStrengthDoseLabel({ strength: ' 5 ml ', prescribed_dose: '  ' })).toBe('5 ml');
    expect(medicationStrengthDoseLabel({ strength: null, prescribed_dose: null })).toBeNull();
  });
});

describe('optionalMedicationText', () => {
  it('stores trimmed text or null without rewriting other fields', () => {
    expect(optionalMedicationText('  2 puffs  ')).toBe('2 puffs');
    expect(optionalMedicationText('   ')).toBeNull();
    expect(optionalMedicationText(null)).toBeNull();
  });
});
