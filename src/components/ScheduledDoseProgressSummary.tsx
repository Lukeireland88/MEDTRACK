import type { ScheduledDoseProgress } from '../utils/scheduledDoseProgress';

interface ScheduledDoseProgressSummaryProps {
  progress: ScheduledDoseProgress;
  dateLabel: string;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export default function ScheduledDoseProgressSummary({
  progress,
  dateLabel,
}: ScheduledDoseProgressSummaryProps) {
  const { scheduled, recorded, taken, notTaken, awaiting } = progress;
  const recordedPct = scheduled > 0 ? Math.round((recorded / scheduled) * 100) : 0;
  const takenWidth = pct(taken, scheduled);
  const notTakenWidth = pct(notTaken, scheduled);

  return (
    <section
      className="mb-3 shrink-0 rounded-2xl surface-glass px-3 py-3 sm:px-4"
      aria-labelledby="scheduled-dose-progress-title"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="scheduled-dose-progress-title" className="text-sm font-semibold text-slate-900">
          Scheduled dose progress
        </h2>
        <p className="text-xs text-slate-600">{dateLabel}</p>
      </div>

      {scheduled === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No scheduled doses for this day.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-700">
            <span className="font-semibold text-slate-900">{recorded}</span> of {scheduled} recorded
            <span className="text-slate-500"> · {recordedPct}%</span>
          </p>

          <div
            className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={scheduled}
            aria-valuenow={recorded}
            aria-label={`${recorded} of ${scheduled} scheduled doses recorded`}
          >
            <div className="h-full bg-emerald-500" style={{ width: `${takenWidth}%` }} />
            <div className="h-full bg-rose-400" style={{ width: `${notTakenWidth}%` }} />
          </div>

          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Recorded</dt>
              <dd className="font-semibold text-slate-900">{recorded}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Taken</dt>
              <dd className="font-semibold text-emerald-800">{taken}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Not taken</dt>
              <dd className="font-semibold text-rose-800">{notTaken}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Awaiting</dt>
              <dd className="font-semibold text-slate-800">{awaiting}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
