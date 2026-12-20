import { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, NotebookPen, Pill, Plus, Settings } from 'lucide-react';
import { historyHrefFromTracker } from '../utils/appNav';
import { useBottomNav } from '../contexts/BottomNavContext';

const tabClass = (active: boolean) =>
  `flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[0.7rem] font-semibold touch-manipulation ${
    active ? 'bg-brand-600 text-white shadow-brand-sm' : 'text-slate-600 hover:bg-white/80'
  }`;

export default function AppBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { action } = useBottomNav();
  const addActive = action === 'add';
  const observeActive = action === 'observe';
  const todayActive = location.pathname === '/' && !addActive && !observeActive;

  useEffect(() => {
    document.body.classList.add('has-app-bottom-nav');
    return () => document.body.classList.remove('has-app-bottom-nav');
  }, []);

  const openTrackerAction = (state: { openAddMedication?: boolean; openObserve?: boolean }) => {
    navigate('/', { state });
  };

  return (
    <nav
      className="app-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-white/70 bg-white/90 px-2 pt-1.5 shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.35)] backdrop-blur-md lg:hidden"
      aria-label="My Meds"
    >
      <div className="mx-auto grid max-w-4xl grid-cols-5 gap-1 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          className={tabClass(todayActive)}
          aria-label="Today"
          aria-current={todayActive ? 'page' : undefined}
          onClick={() => navigate('/')}
        >
          <Pill className="h-5 w-5" aria-hidden />
          <span>Today</span>
        </button>
        <button
          type="button"
          className={tabClass(addActive)}
          aria-label="Add medication"
          aria-pressed={addActive}
          onClick={() => openTrackerAction({ openAddMedication: true })}
        >
          <Plus className="h-5 w-5" aria-hidden />
          <span>Add</span>
        </button>
        <button
          type="button"
          className={tabClass(observeActive)}
          aria-label="Add an observation"
          aria-pressed={observeActive}
          onClick={() => openTrackerAction({ openObserve: true })}
        >
          <NotebookPen className="h-5 w-5" aria-hidden />
          <span>Observe</span>
        </button>
        <button
          type="button"
          className={tabClass(location.pathname === '/history')}
          aria-current={location.pathname === '/history' ? 'page' : undefined}
          aria-label="History"
          onClick={() => navigate(historyHrefFromTracker())}
        >
          <ClipboardList className="h-5 w-5" aria-hidden />
          <span>History</span>
        </button>
        <NavLink
          to="/settings"
          className={({ isActive }) => tabClass(isActive)}
          aria-label="Settings"
        >
          <Settings className="h-5 w-5" aria-hidden />
          <span>Settings</span>
        </NavLink>
      </div>
    </nav>
  );
}
