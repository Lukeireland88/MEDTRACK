import { useEffect, useId, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addLocalDays,
  formatDateNavDateLine,
  formatDateNavDateLineCompact,
  formatDateNavHeading,
  toLocalDateKey,
  toLocalDateOnly,
} from '../utils/dateUtils';

interface DateNavProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
}

type PickerView = 'days' | 'months' | 'years';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2026, month, 1).toLocaleDateString('en-GB', { month: 'short' })
);
const YEAR_PAGE_SIZE = 12;

const navButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-brand-600 touch-manipulation transition-colors hover:bg-brand-50 hover:text-brand-700 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 lg:h-9 lg:w-9';

const choiceButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-2 text-sm font-semibold touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600';

const todayButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 px-0 text-[0.65rem] font-semibold leading-none text-brand-700 touch-manipulation transition-colors hover:bg-brand-100 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:w-auto sm:px-3 sm:text-sm lg:h-9';

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function monthGrid(month: Date): Array<Date | null> {
  const first = startOfMonth(month);
  const mondayOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: Array<Date | null> = [];
  for (let i = 0; i < mondayOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(first.getFullYear(), first.getMonth(), day));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function yearPageStart(year: number): number {
  return year - (year % YEAR_PAGE_SIZE);
}

export default function DateNav({ selectedDate, onDateChange }: DateNavProps) {
  const pickerId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerView, setPickerView] = useState<PickerView>('days');
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(selectedDate));
  const [yearPage, setYearPage] = useState(() => yearPageStart(selectedDate.getFullYear()));
  const now = new Date();
  const isToday = toLocalDateKey(selectedDate) === toLocalDateKey(now);
  const heading = formatDateNavHeading(selectedDate, now);
  const dateLine = formatDateNavDateLine(selectedDate);
  const compactDateLine = formatDateNavDateLineCompact(selectedDate);
  const monthName = visibleMonth.toLocaleDateString('en-GB', { month: 'long' });
  const yearLabel = String(visibleMonth.getFullYear());
  const yearPageEnd = yearPage + YEAR_PAGE_SIZE - 1;

  useEffect(() => {
    if (!pickerOpen) return;
    setVisibleMonth(startOfMonth(selectedDate));
    setPickerView('days');
    setYearPage(yearPageStart(selectedDate.getFullYear()));
  }, [pickerOpen, selectedDate]);

  useEffect(() => {
    if (!pickerOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (pickerView !== 'days') {
        setPickerView('days');
        return;
      }
      setPickerOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setPickerOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [pickerOpen, pickerView]);

  const handlePrevDay = () => {
    onDateChange(addLocalDays(selectedDate, -1));
  };

  const handleNextDay = () => {
    onDateChange(addLocalDays(selectedDate, 1));
  };

  const handleToday = () => {
    onDateChange(toLocalDateOnly(new Date()));
    setPickerOpen(false);
  };

  const handleChooseDay = (day: Date) => {
    onDateChange(toLocalDateOnly(day));
    setPickerOpen(false);
  };

  const handleChooseMonth = (month: number) => {
    setVisibleMonth(new Date(visibleMonth.getFullYear(), month, 1));
    setPickerView('days');
  };

  const handleChooseYear = (year: number) => {
    setVisibleMonth(new Date(year, visibleMonth.getMonth(), 1));
    setYearPage(yearPageStart(year));
    setPickerView('days');
  };

  return (
    <div ref={rootRef} className="relative mb-1 sm:mb-2">
      <div className="relative flex items-center rounded-2xl border border-brand-200/80 bg-white px-0 py-1 shadow-brand-sm min-[320px]:px-0.5 sm:px-1.5 sm:py-1.5 lg:py-1">
        <button
          type="button"
          onClick={handlePrevDay}
          className={navButtonClass}
          aria-label="Previous day"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden />
        </button>

        <span className={`${todayButtonClass} invisible pointer-events-none`} aria-hidden>
          <span className="sm:hidden">Today</span>
          <span className="hidden sm:inline">Back to today</span>
        </span>

        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-0.5 py-1 text-center touch-manipulation transition-colors hover:bg-brand-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:px-1 lg:min-h-9 lg:py-0.5"
          aria-label="Choose date"
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          aria-controls={pickerId}
        >
          <span className="max-w-full truncate whitespace-nowrap text-[clamp(0.9rem,4.2vw,1.125rem)] font-bold leading-tight text-brand-700 sm:text-lg lg:text-base">
            {heading}
          </span>
          <span className="mt-0.5 flex max-w-full items-center justify-center gap-1 text-[clamp(0.62rem,2.8vw,0.75rem)] font-medium leading-tight text-slate-500 sm:text-sm lg:mt-0 lg:text-xs">
            <span className="truncate whitespace-nowrap min-[320px]:hidden">{compactDateLine}</span>
            <span className="hidden truncate whitespace-nowrap min-[320px]:inline">{dateLine}</span>
            <Calendar className="hidden h-3.5 w-3.5 shrink-0 text-brand-600 min-[320px]:block" strokeWidth={2} aria-hidden />
          </span>
        </button>

        <button
          type="button"
          onClick={handleToday}
          className={`${todayButtonClass} ${isToday ? 'invisible pointer-events-none' : ''}`}
          aria-label="Back to today"
          aria-hidden={isToday}
          tabIndex={isToday ? -1 : 0}
          disabled={isToday}
        >
          <span className="sm:hidden">Today</span>
          <span className="hidden sm:inline">Back to today</span>
        </button>

        <button
          type="button"
          onClick={handleNextDay}
          className={navButtonClass}
          aria-label="Next day"
        >
          <ChevronRight className="h-6 w-6" strokeWidth={2.25} aria-hidden />
        </button>
      </div>

      {pickerOpen && (
        <div
          id={pickerId}
          role="dialog"
          aria-modal="true"
          aria-label="Choose date"
          className="absolute left-1/2 z-30 mt-2 w-[min(100%,22.5rem)] -translate-x-1/2 rounded-2xl border border-brand-200/80 bg-white p-2 shadow-brand-sm sm:p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (pickerView === 'years') {
                  setYearPage((page) => page - YEAR_PAGE_SIZE);
                  return;
                }
                if (pickerView === 'months') {
                  setVisibleMonth(
                    new Date(visibleMonth.getFullYear() - 1, visibleMonth.getMonth(), 1)
                  );
                  return;
                }
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1)
                );
              }}
              className={navButtonClass}
              aria-label={
                pickerView === 'years'
                  ? 'Previous years'
                  : pickerView === 'months'
                    ? 'Previous year'
                    : 'Previous month'
              }
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.25} aria-hidden />
            </button>

            {pickerView === 'years' ? (
              <p className="min-w-0 truncate text-sm font-bold text-brand-700 sm:text-base">
                {yearPage} – {yearPageEnd}
              </p>
            ) : (
              <div className="flex min-w-0 items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setPickerView('months')}
                  className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-bold text-brand-700 touch-manipulation hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-base"
                  aria-label={`Choose month, ${monthName}`}
                >
                  {monthName}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYearPage(yearPageStart(visibleMonth.getFullYear()));
                    setPickerView('years');
                  }}
                  className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-bold text-brand-700 touch-manipulation hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-base"
                  aria-label={`Choose year, ${yearLabel}`}
                >
                  {yearLabel}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (pickerView === 'years') {
                  setYearPage((page) => page + YEAR_PAGE_SIZE);
                  return;
                }
                if (pickerView === 'months') {
                  setVisibleMonth(
                    new Date(visibleMonth.getFullYear() + 1, visibleMonth.getMonth(), 1)
                  );
                  return;
                }
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1)
                );
              }}
              className={navButtonClass}
              aria-label={
                pickerView === 'years'
                  ? 'Next years'
                  : pickerView === 'months'
                    ? 'Next year'
                    : 'Next month'
              }
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2.25} aria-hidden />
            </button>
          </div>

          {pickerView === 'months' && (
            <div className="grid grid-cols-3 gap-1">
              {MONTHS.map((label, month) => {
                const current =
                  now.getMonth() === month && now.getFullYear() === visibleMonth.getFullYear();
                const monthLabel = new Date(visibleMonth.getFullYear(), month, 1).toLocaleDateString(
                  'en-GB',
                  { month: 'long', year: 'numeric' }
                );
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleChooseMonth(month)}
                    aria-label={monthLabel}
                    aria-pressed={visibleMonth.getMonth() === month}
                    className={`${choiceButtonClass} ${
                      visibleMonth.getMonth() === month
                        ? 'bg-brand-600 text-white shadow-brand-sm'
                        : current
                          ? 'bg-brand-50 text-brand-800 hover:bg-brand-100'
                          : 'text-slate-800 hover:bg-brand-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {pickerView === 'years' && (
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: YEAR_PAGE_SIZE }, (_, index) => yearPage + index).map((year) => {
                const current = year === now.getFullYear();
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => handleChooseYear(year)}
                    aria-label={`Year ${year}`}
                    aria-pressed={year === visibleMonth.getFullYear()}
                    className={`${choiceButtonClass} ${
                      year === visibleMonth.getFullYear()
                        ? 'bg-brand-600 text-white shadow-brand-sm'
                        : current
                          ? 'bg-brand-50 text-brand-800 hover:bg-brand-100'
                          : 'text-slate-800 hover:bg-brand-50'
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          )}

          {pickerView === 'days' && (
            <>
              <div className="mb-1 grid grid-cols-7 gap-0.5 sm:gap-1">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="py-1 text-center text-[0.7rem] font-semibold text-slate-500"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                {monthGrid(visibleMonth).map((day, index) => {
                  if (!day) {
                    return <div key={`empty-${index}`} className="min-h-11" />;
                  }
                  const key = toLocalDateKey(day);
                  const selected = key === toLocalDateKey(selectedDate);
                  const today = key === toLocalDateKey(now);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleChooseDay(day)}
                      aria-label={formatDateNavDateLine(day)}
                      aria-current={today ? 'date' : undefined}
                      aria-pressed={selected}
                      className={`inline-flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                        selected
                          ? 'bg-brand-600 text-white shadow-brand-sm'
                          : today
                            ? 'bg-brand-50 text-brand-800 hover:bg-brand-100'
                            : 'text-slate-800 hover:bg-brand-50'
                      }`}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
