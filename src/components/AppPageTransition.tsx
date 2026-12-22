import { useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { appShellTransitionDirection, type AppShellTransition } from '../utils/appNav';

export default function AppPageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const previousPathRef = useRef(location.pathname);
  const directionRef = useRef<AppShellTransition>('none');

  if (previousPathRef.current !== location.pathname) {
    directionRef.current = appShellTransitionDirection(previousPathRef.current, location.pathname);
    previousPathRef.current = location.pathname;
  }

  return (
    <div
      key={location.pathname}
      className={`app-page-transition app-page-transition-${directionRef.current}`}
    >
      {children}
    </div>
  );
}
