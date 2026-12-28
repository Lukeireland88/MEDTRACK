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
  children,
}: {
  title: string;
  description?: string;
  backTo: string;
  backLabel: string;
  icon: ReactNode;
  framed?: boolean;
  children: ReactNode;
}) {
  const pageBg = usePageBackgroundProps();

  return (
    <div className="app-page app-shell-page" style={pageBg.style}>
      <div className="app-shell-column mx-auto flex h-full flex-col px-2 sm:px-4">
        <header className="shrink-0 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-6 sm:pt-6 lg:pb-3 lg:pt-3">
          <Link
            to={backTo}
            className={`app-page-link mb-3 items-center gap-2 text-sm font-semibold transition-colors ${
              backTo === '/' ? 'hidden lg:inline-flex' : 'inline-flex'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm sm:h-12 sm:w-12 lg:h-10 lg:w-10"
              aria-hidden
            >
              {icon}
            </div>
            <div className="min-w-0">
              <h1 className="app-page-title text-2xl font-bold tracking-tight sm:text-3xl lg:text-2xl">{title}</h1>
              {description ? <p className="app-page-muted mt-1 text-sm">{description}</p> : null}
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
