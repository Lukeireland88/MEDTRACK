import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  ClipboardPlus,
  Droplets,
  Gauge,
  Heart,
  HeartPulse,
  NotebookPen,
  Stethoscope,
  Thermometer,
  Eye,
} from 'lucide-react';
import {
  OBSERVATION_ACTIONS,
  type ObservationActionId,
} from '../utils/observationActions';

const ACTION_ICONS: Record<ObservationActionId, LucideIcon> = {
  note: NotebookPen,
  seizure: Activity,
  bp: HeartPulse,
  pulse: Heart,
  spo2: Droplets,
  temp: Thermometer,
  pain_score: Gauge,
  alertness: Eye,
  visit: Stethoscope,
  other: ClipboardPlus,
};

export default function ObservationActionGrid({
  onPick,
}: {
  onPick: (id: ObservationActionId) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
      {OBSERVATION_ACTIONS.map((action) => {
        const Icon = ACTION_ICONS[action.id];
        return (
          <button
            key={action.id}
            type="button"
            onClick={() => onPick(action.id)}
            className="surface-glass-interactive flex min-h-[5.25rem] flex-col items-start justify-center gap-2 rounded-2xl px-3.5 py-3 text-left touch-manipulation active:translate-y-px sm:min-h-[5.75rem] sm:px-4"
            aria-label={action.label}
          >
            <Icon className="h-6 w-6 text-brand-600" strokeWidth={2} aria-hidden />
            <span className="text-sm font-semibold leading-snug text-slate-900 sm:text-base">
              {action.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
