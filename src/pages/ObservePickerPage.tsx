import { useNavigate } from 'react-router-dom';
import { NotebookPen } from 'lucide-react';
import AddLogPickerModal from '../components/AddLogPickerModal';
import AppFormPage from '../components/AppFormPage';
import RequireSignedIn from '../components/RequireSignedIn';
import { observationActionById } from '../utils/observationActions';

export default function ObservePickerPage() {
  return (
    <RequireSignedIn>
      <ObservePickerScreen />
    </RequireSignedIn>
  );
}

function ObservePickerScreen() {
  const navigate = useNavigate();

  return (
    <AppFormPage
      title="Observations"
      description="What would you like to record?"
      backTo="/"
      backLabel="Back to today"
      icon={<NotebookPen className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />}
      framed={false}
    >
      <AddLogPickerModal
        isOpen
        layout="page"
        onClose={() => navigate('/')}
        onPick={(id) => navigate(observationActionById(id).href)}
      />
    </AppFormPage>
  );
}
