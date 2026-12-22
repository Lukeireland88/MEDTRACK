import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { scrollOverflowState } from '../utils/scrollOverflow';

const arrowClass =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-600 touch-manipulation transition-colors hover:bg-gray-200/80 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-45';

export default function HistoryLegendScroller({ children }: { children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const update = () => {
      const next = scrollOverflowState(el.scrollLeft, el.clientWidth, el.scrollWidth);
      setCanScrollLeft(next.canScrollUp);
      setCanScrollRight(next.canScrollDown);
    };

    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);

    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(120, Math.round(el.clientWidth * 0.7)),
      behavior: 'smooth',
    });
  };

  const showArrows = canScrollLeft || canScrollRight;

  return (
    <div className="mt-1 flex items-center gap-0.5">
      {showArrows && (
        <button
          type="button"
          className={arrowClass}
          onClick={() => scrollByPage(-1)}
          disabled={!canScrollLeft}
          aria-label="Show previous event filters"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      )}
      <div
        ref={scrollerRef}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-xs text-gray-500 overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {showArrows && (
        <button
          type="button"
          className={arrowClass}
          onClick={() => scrollByPage(1)}
          disabled={!canScrollRight}
          aria-label="Show more event filters"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
