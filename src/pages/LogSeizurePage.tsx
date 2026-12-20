import { useNavigate } from 'react-router-dom';
import { Activity } from 'lucide-react';
import LogSeizureModal from '../components/LogSeizureModal';
import AppFormPage from '../components/AppFormPage';
import RequireSignedIn from '../components/RequireSignedIn';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { readRememberedTrackerDate } from '../utils/appNav';
import { saveSeizureRecord } from '../utils/observationRecords';

export default function LogSeizurePage() {
  return (
    <RequireSignedIn>
      <LogSeizureScreen />
    </RequireSignedIn>
  );
}

function LogSeizureScreen() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showError } = useToast();

  return (
    <AppFormPage
      title="Log seizure"
      description="Record when it happened and how long it lasted."
      backTo="/observe"
      backLabel="Back to observations"
      icon={<Activity className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />}
    >
      <LogSeizureModal
        isOpen
        layout="page"
        selectedDate={readRememberedTrackerDate()}
        onClose={() => navigate('/observe')}
        onConfirm={async (payload) => {
          if (!user) return;
          await saveSeizureRecord({ userId: user.id, payload, showError });
          navigate('/');
        }}
      />
    </AppFormPage>
  );
}
