import { useRef, type KeyboardEvent } from 'react';
import { ArrowUpDown } from 'lucide-react';

interface TimeSlotPickerProps {
  selectedTimeSlot: string;
  onTimeSlotChange: (timeSlot: string) => void;
  availableTimeSlots: string[];
  /** Outstanding scheduled recordings per session name. */
  outstandingBySession?: Record<string, number>;
  /** Mobile: compact reorder control in the session header (desktop uses the table header). */
  reorderMode?: boolean;
  onToggleReorder?: () => void;
}

function ReorderHeaderButton({
  reorderMode,
  onToggleReorder,
}: {
  reorderMode: boolean;
  onToggleReorder: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggleReorder();
      }}
      className={`lg:hidden inline-flex items-center justify-center rounded-lg p-1.5 shrink-0 transition-colors touch-manipulation ${
        reorderMode
          ? 'bg-slate-900 text-white'
          : 'text-slate-600 hover:bg-slate-200/80'
      }`}
      aria-pressed={reorderMode}
      title={reorderMode ? 'Done reordering' : 'Reorder medications'}
      aria-label={reorderMode ? 'Done reordering' : 'Reorder medications'}
    >
      <ArrowUpDown className="w-4 h-4" />
    </button>
  );
}

function outstandingLabel(count: number): string {
  if (count <= 0) return 'none outstanding';
  return `${count} outstanding`;
}

export default function TimeSlotPicker({
  selectedTimeSlot,
  onTimeSlotChange,
  availableTimeSlots,
  outstandingBySession = {},
  reorderMode = false,
  onToggleReorder,
}: TimeSlotPickerProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectAndFocus = (timeSlot: string) => {
    onTimeSlotChange(timeSlot);
    requestAnimationFrame(() => {
      tabRefs.current[timeSlot]?.focus();
    });
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, slot: string) => {
    const idx = availableTimeSlots.indexOf(slot);
    if (idx < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectAndFocus(availableTimeSlots[(idx + 1) % availableTimeSlots.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectAndFocus(
        availableTimeSlots[(idx - 1 + availableTimeSlots.length) % availableTimeSlots.length]
      );
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectAndFocus(availableTimeSlots[0]);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectAndFocus(availableTimeSlots[availableTimeSlots.length - 1]);
    }
  };

  const reorderBtn =
    onToggleReorder != null ? (
      <ReorderHeaderButton reorderMode={reorderMode} onToggleReorder={onToggleReorder} />
    ) : null;

  if (availableTimeSlots.length === 0) {
    return (
      <div className="px-2 py-2 sm:px-3 sm:py-2.5 border-b border-slate-200/90 bg-slate-50/95 text-center text-slate-600 text-sm sm:text-base rounded-t-2xl font-medium">
        Session tabs appear here once a medication is assigned to Morning, Evening, or another
        session.
      </div>
    );
  }

  return (
    <div className="border-b border-slate-200/90 bg-slate-50/95 rounded-t-2xl">
      <div className="flex items-center gap-1.5 px-2 py-2 sm:px-3 lg:py-1.5">
        {reorderBtn}
        <div
          id="session-tablist"
          role="tablist"
          aria-label="Medication sessions"
          className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5"
        >
          {availableTimeSlots.map((slot) => {
            const selected = selectedTimeSlot === slot;
            const outstanding = outstandingBySession[slot] ?? 0;
            return (
              <button
                key={slot}
                ref={(el) => {
                  tabRefs.current[slot] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`${slot}, ${outstandingLabel(outstanding)}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onTimeSlotChange(slot)}
                onKeyDown={(e) => onTabKeyDown(e, slot)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm font-semibold touch-manipulation sm:px-3 lg:py-1 ${
                  selected
                    ? 'border-brand-600 bg-brand-50 text-brand-800 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span className="max-w-[9.5rem] truncate sm:max-w-[12rem]">{slot}</span>
                <span
                  className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    outstanding > 0
                      ? selected
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-800 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                  aria-hidden
                >
                  {outstanding}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
