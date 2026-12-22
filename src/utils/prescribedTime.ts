/** Normalise a stored or entered time to `HH:mm`, or null when blank/invalid. */
export function normalizePrescribedTime(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Display label such as `9:00 pm`. Returns null when no valid time is stored. */
export function formatPrescribedTimeLabel(value: string | null | undefined): string | null {
  const normalized = normalizePrescribedTime(value);
  if (!normalized) return null;
  const [hours, minutes] = normalized.split(':').map(Number);
  return new Date(2026, 0, 1, hours, minutes).toLocaleTimeString('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function prescribedTimeForSession(
  slotTimes: Record<string, string> | null | undefined,
  sessionName: string | null | undefined
): string | null {
  if (!slotTimes || !sessionName) return null;
  return normalizePrescribedTime(slotTimes[sessionName]);
}

export function formatSessionListWithTimes(
  names: string[],
  slotTimes?: Record<string, string> | null
): string {
  return names
    .map((name) => {
      const time = formatPrescribedTimeLabel(prescribedTimeForSession(slotTimes, name));
      return time ? `${name} ${time}` : name;
    })
    .join(', ');
}
