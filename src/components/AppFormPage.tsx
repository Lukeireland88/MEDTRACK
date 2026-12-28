import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';

export default function AppFormPage({
  title,
  description,
  backTo,
  backLabel,
  icon,
  framed = true,
  compact = false,
  children,
}: {
  title: string;
  description?: string;
  backTo: string;
  backLabel: string;
  icon: ReactNode;
  framed?: boolean;
  compact?: boolean;
  children: ReactNode;
}) {
  const pageBg = usePageBackgroundProps();

  return (
    <div className="app-page app-shell-page" style={pageBg.style}>
      <div className="app-shell-column mx-auto flex h-full flex-col px-2 sm:px-4">
        <header
          className={`shrink-0 pt-[max(0.5rem,env(safe-area-inset-top))] ${
            compact ? 'pb-2 sm:pb-3 lg:pb-2 lg:pt-2' : 'pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-6 sm:pt-6 lg:pb-3 lg:pt-3'
          }`}
        >
          <Link
            to={backTo}
            className={`app-page-link items-center gap-2 text-sm font-semibold transition-colors ${
              compact ? 'mb-1.5' : 'mb-3'
            } ${backTo === '/' ? 'hidden lg:inline-flex' : 'inline-flex'}`}
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          <div className={`flex items-start ${compact ? 'gap-2.5' : 'gap-3'}`}>
            <div
              className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm ${
                compact ? 'h-9 w-9' : 'h-11 w-11 sm:h-12 sm:w-12 lg:h-10 lg:w-10'
              }`}
              aria-hidden
            >
              {icon}
            </div>
            <div className="min-w-0">
              <h1
                className={`app-page-title font-bold tracking-tight ${
                  compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl lg:text-2xl'
                }`}
              >
                {title}
              </h1>
              {description ? (
                <p className={`app-page-muted ${compact ? 'mt-0.5 text-xs' : 'mt-1 text-sm'}`}>{description}</p>
              ) : null}
            </div>
          </div>
        </header>
        {framed ? (
          <div className="mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl surface-glass sm:mb-6">
            {children}
          </div>
        ) : (
          <div className="mb-3 flex min-h-0 flex-1 flex-col sm:mb-6">{children}</div>
        )}
      </div>
    </div>
  );
}
