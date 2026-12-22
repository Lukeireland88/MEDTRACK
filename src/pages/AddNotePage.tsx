import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { StickyNote } from 'lucide-react';
import AddEventModal from '../components/AddEventModal';
import AppFormPage from '../components/AppFormPage';
import RequireSignedIn from '../components/RequireSignedIn';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { readRememberedTrackerDate } from '../utils/appNav';
import {
  observationActionFromSearch,
  observationFormCopy,
  observationPresetForAction,
} from '../utils/observationActions';
import { saveTimelineEventRecord } from '../utils/observationRecords';

export default function AddNotePage() {
  return (
    <RequireSignedIn>
      <AddNoteScreen />
    </RequireSignedIn>
  );
}

function AddNoteScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showError } = useToast();
  const actionId = observationActionFromSearch(searchParams.get('kind'));
  const preset = useMemo(() => observationPresetForAction(actionId), [actionId]);
  const copy = observationFormCopy(actionId);

  return (
    <AppFormPage
      title={copy.title}
      description={copy.description}
      backTo="/observe"
      backLabel="Back to observations"
      icon={<StickyNote className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />}
    >
      <AddEventModal
        isOpen
        layout="page"
        selectedDate={readRememberedTrackerDate()}
        initialPreset={preset}
        onClose={() => navigate('/observe')}
        onConfirm={async (payload) => {
          if (!user) return;
          await saveTimelineEventRecord({ userId: user.id, payload, showError });
          navigate('/');
        }}
      />
    </AppFormPage>
  );
}
