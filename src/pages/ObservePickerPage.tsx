import { useNavigate } from 'react-router-dom';
import { NotebookPen } from 'lucide-react';
import AddLogPickerModal from '../components/AddLogPickerModal';
import AppFormPage from '../components/AppFormPage';
import RequireSignedIn from '../components/RequireSignedIn';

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
      description="Choose what you want to record."
      backTo="/"
      backLabel="Back to today"
      icon={<NotebookPen className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />}
      framed={false}
    >
      <AddLogPickerModal
        isOpen
        layout="page"
        onClose={() => navigate('/')}
        onPickSeizure={() => navigate('/observe/seizure')}
        onPickNote={() => navigate('/observe/note')}
      />
    </AppFormPage>
  );
}
