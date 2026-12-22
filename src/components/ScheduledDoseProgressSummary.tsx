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
  const { scheduled, recorded, taken, notTaken, pending, notRecorded } = progress;
  const recordedPct = scheduled > 0 ? Math.round((recorded / scheduled) * 100) : 0;
  const takenWidth = pct(taken, scheduled);
  const notTakenWidth = pct(notTaken, scheduled);

  const bar = (
    <div
      className="flex h-1.5 overflow-hidden rounded-full bg-slate-200 sm:h-2.5 lg:h-2"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={scheduled}
      aria-valuenow={recorded}
      aria-label={`${recorded} of ${scheduled} scheduled doses recorded`}
    >
      <div className="h-full bg-emerald-500" style={{ width: `${takenWidth}%` }} />
      <div className="h-full bg-rose-400" style={{ width: `${notTakenWidth}%` }} />
    </div>
  );

  return (
    <section
      className="mt-1 mb-1 shrink-0 rounded-2xl surface-glass px-3 py-2 sm:mt-0 sm:mb-0 sm:px-4 sm:py-3 lg:mb-2 lg:mt-0 lg:px-3 lg:py-2"
      aria-labelledby="scheduled-dose-progress-title"
    >
      <h2 id="scheduled-dose-progress-title" className="sr-only">
        Scheduled dose progress
      </h2>
      {scheduled === 0 ? (
        <>
          <p className="text-sm font-semibold text-slate-900">Scheduled dose progress</p>
          <p className="mt-1 text-sm text-slate-600">No scheduled doses for this day.</p>
        </>
      ) : (
        <>
          <div className="sm:hidden">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {recorded} of {scheduled} recorded
              </p>
              <p className="text-xs font-medium text-slate-500">{recordedPct}%</p>
            </div>
            <div className="mt-1.5">{bar}</div>
            <p className="mt-1.5 text-[11px] leading-snug text-slate-600">
              <span className="font-semibold text-emerald-800">{taken} taken</span>
              <span aria-hidden> · </span>
              <span className="font-semibold text-rose-800">{notTaken} not taken</span>
              <span aria-hidden> · </span>
              <span className="font-semibold text-sky-800">{pending} pending</span>
              <span aria-hidden> · </span>
              <span className="font-semibold text-slate-800">{notRecorded} not recorded</span>
            </p>
          </div>

          <div className="hidden sm:block">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-semibold text-slate-900">Scheduled dose progress</p>
              <p className="text-xs text-slate-600">{dateLabel}</p>
            </div>
            <p className="mt-1 text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{recorded}</span> of {scheduled} recorded
              <span className="text-slate-500"> · {recordedPct}%</span>
            </p>
            <div className="mt-2 lg:mt-1.5">{bar}</div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-5 lg:mt-1.5">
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
                <dt className="text-slate-500">Pending</dt>
                <dd className="font-semibold text-sky-800">{pending}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Not recorded</dt>
                <dd className="font-semibold text-slate-800">{notRecorded}</dd>
              </div>
            </dl>
          </div>
        </>
      )}
    </section>
  );
}
