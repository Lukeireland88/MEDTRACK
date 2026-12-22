import type { ScheduledDoseProgress } from '../utils/scheduledDoseProgress';

interface ScheduledDoseProgressSummaryProps {
  progress: ScheduledDoseProgress;
  dateLabel: string;
  /** Above the table on larger screens; compact overview at the end of the mobile list. */
  placement?: 'above' | 'list-end';
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export default function ScheduledDoseProgressSummary({
  progress,
  dateLabel,
  placement = 'above',
}: ScheduledDoseProgressSummaryProps) {
  const listEnd = placement === 'list-end';
  const titleId = listEnd
    ? 'scheduled-dose-progress-title-mobile'
    : 'scheduled-dose-progress-title';
  const { scheduled, recorded, taken, notTaken, awaiting } = progress;
  const recordedPct = scheduled > 0 ? Math.round((recorded / scheduled) * 100) : 0;
  const takenWidth = pct(taken, scheduled);
  const notTakenWidth = pct(notTaken, scheduled);

  const bar = (
    <div
      className="flex h-1.5 overflow-hidden rounded-full bg-slate-200 sm:h-2.5"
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
      className={
        listEnd
          ? 'mt-1 border-t border-slate-200 px-3 py-3'
          : 'mb-2 shrink-0 rounded-2xl surface-glass px-3 py-2 sm:mb-3 sm:px-4 sm:py-3'
      }
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className="sr-only">
        Scheduled dose progress
      </h2>
      {scheduled === 0 ? (
        <>
          <p className="text-sm font-semibold text-slate-900">Scheduled dose progress</p>
          <p className="mt-1 text-sm text-slate-600">No scheduled doses for this day.</p>
        </>
      ) : (
        <>
          <div className={listEnd ? '' : 'sm:hidden'}>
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
              <span className="font-semibold text-slate-800">{awaiting} awaiting</span>
            </p>
          </div>

          <div className={listEnd ? 'hidden' : 'hidden sm:block'}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-semibold text-slate-900">Scheduled dose progress</p>
              <p className="text-xs text-slate-600">{dateLabel}</p>
            </div>
            <p className="mt-1 text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{recorded}</span> of {scheduled} recorded
              <span className="text-slate-500"> · {recordedPct}%</span>
            </p>
            <div className="mt-2">{bar}</div>
            <dl className="mt-2 grid grid-cols-4 gap-x-3 gap-y-1 text-xs">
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
          </div>
        </>
      )}
    </section>
  );
}
