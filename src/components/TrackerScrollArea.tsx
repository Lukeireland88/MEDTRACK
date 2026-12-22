import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { scrollOverflowState } from '../utils/scrollOverflow';

export default function TrackerScrollArea({ children }: { children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [canScrollUp, setCanScrollUp] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const update = () => {
      const next = scrollOverflowState(el.scrollTop, el.clientHeight, el.scrollHeight);
      setCanScrollDown(next.canScrollDown);
      setCanScrollUp(next.canScrollUp);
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

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollerRef}
        className="app-tracker-scroll h-full min-h-0 overflow-y-scroll overscroll-contain"
      >
        {children}
      </div>

      {canScrollUp && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-white/90 to-transparent"
          aria-hidden
        />
      )}

      {canScrollDown && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-end bg-gradient-to-t from-white via-white/90 to-transparent px-3 pb-2 pt-10"
          aria-hidden
        >
          <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-brand-800 shadow-sm">
            Scroll for more
            <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </div>
      )}
    </div>
  );
}
