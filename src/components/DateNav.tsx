import { useRef, type ChangeEvent } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addLocalDays,
  formatDateNavDateLine,
  formatDateNavHeading,
  fromDateInputValue,
  toDateInputValue,
  toLocalDateKey,
  toLocalDateOnly,
} from '../utils/dateUtils';

interface DateNavProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
}

const navButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-brand-600 touch-manipulation transition-colors hover:bg-brand-50 hover:text-brand-700 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600';

export default function DateNav({ selectedDate, onDateChange }: DateNavProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const now = new Date();
  const isToday = toLocalDateKey(selectedDate) === toLocalDateKey(now);
  const heading = formatDateNavHeading(selectedDate, now);
  const dateLine = formatDateNavDateLine(selectedDate);

  const handlePrevDay = () => {
    onDateChange(addLocalDays(selectedDate, -1));
  };

  const handleNextDay = () => {
    onDateChange(addLocalDays(selectedDate, 1));
  };

  const handleToday = () => {
    onDateChange(toLocalDateOnly(new Date()));
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      onDateChange(fromDateInputValue(e.target.value));
    }
  };

  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
    } catch {
      // Some browsers reject showPicker; fall through to a direct click.
    }
    input.focus();
    input.click();
  };

  return (
    <div className="mb-1 sm:mb-2">
      <div className="relative flex items-center rounded-2xl border border-brand-200/80 bg-white px-1 py-1 shadow-brand-sm sm:px-1.5 sm:py-1.5">
        <button
          type="button"
          onClick={handlePrevDay}
          className={navButtonClass}
          aria-label="Previous day"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden />
        </button>

        <div className="relative min-w-0 flex-1">
          <button
            type="button"
            onClick={openDatePicker}
            className="flex min-h-11 w-full min-w-0 flex-col items-center justify-center rounded-xl px-1 py-1 text-center touch-manipulation transition-colors hover:bg-brand-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            aria-label="Choose date"
            aria-haspopup="dialog"
          >
            <span className="max-w-full truncate whitespace-nowrap text-base font-bold leading-tight text-brand-700 sm:text-lg">
              {heading}
            </span>
            <span className="mt-0.5 flex max-w-full items-center justify-center gap-1 text-[0.7rem] font-medium leading-tight text-slate-500 sm:text-sm">
              <span className="truncate whitespace-nowrap">{dateLine}</span>
              <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-600" strokeWidth={2} aria-hidden />
            </span>
          </button>
          <input
            ref={dateInputRef}
            type="date"
            value={toDateInputValue(selectedDate)}
            onChange={handleInputChange}
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        <button
          type="button"
          onClick={handleNextDay}
          className={navButtonClass}
          aria-label="Next day"
        >
          <ChevronRight className="h-6 w-6" strokeWidth={2.25} aria-hidden />
        </button>
      </div>

      {!isToday && (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={handleToday}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand-200 bg-white px-4 text-sm font-semibold text-brand-700 shadow-brand-sm touch-manipulation transition-colors hover:bg-brand-50 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Back to today
          </button>
        </div>
      )}
    </div>
  );
}
