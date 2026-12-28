import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pill } from 'lucide-react';
import AddMedicationModal, { type MedicationFormData } from '../components/AddMedicationModal';
import AppFormPage from '../components/AppFormPage';
import RequireSignedIn from '../components/RequireSignedIn';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import type { TimeSlot } from '../types';
import { fetchMedicationWithSlotsById } from '../utils/fetchMedicationWithSlots';
import {
  deleteMedicationRecord,
  medicationToFormData,
  saveMedicationRecord,
} from '../utils/medicationRecords';

export default function MedicationFormPage() {
  return (
    <RequireSignedIn>
      <MedicationFormScreen />
    </RequireSignedIn>
  );
}

function MedicationFormScreen() {
  const { medicationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const { showError } = useToast();
  const editing = Boolean(medicationId);
  const [slotDefinitions, setSlotDefinitions] = useState<TimeSlot[]>([]);
  const [editingMedication, setEditingMedication] = useState<MedicationFormData | null>(null);
  const [loading, setLoading] = useState(editing);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('time_slots')
        .select('id, name, sort_order, default_after_hour')
        .order('sort_order', { ascending: true });
      if (cancelled) return;
      if (error) {
        console.error('Error loading time slots:', error);
        setSlotDefinitions([]);
        return;
      }
      setSlotDefinitions((data as TimeSlot[]) ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!medicationId) {
      setEditingMedication(null);
      setLoading(false);
      setMissing(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    (async () => {
      const med = await fetchMedicationWithSlotsById(medicationId, slotDefinitions);
      if (cancelled) return;
      if (!med) {
        setMissing(true);
        setEditingMedication(null);
      } else {
        setMissing(false);
        setEditingMedication(medicationToFormData(med));
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [medicationId, slotDefinitions]);

  const goHome = () => navigate('/');

  const handleSave = async (formData: MedicationFormData) => {
    if (!user) return;
    const saved = await saveMedicationRecord({
      userId: user.id,
      formData,
      confirm,
      showError,
    });
    if (saved) goHome();
  };

  const handleDelete = async (id: string) => {
    const deleted = await deleteMedicationRecord({ medicationId: id, showError });
    if (deleted) goHome();
  };

  return (
    <AppFormPage
      title={editing ? 'Edit medication' : 'Add medication'}
      description={
        editing
          ? 'Update the name, dose details, schedule, and instructions for this medication.'
          : 'Keep your medication details in one place.'
      }
      backTo="/"
      backLabel="Back to today"
      icon={<Pill className="h-6 w-6 sm:h-7 sm:w-7 lg:h-5 lg:w-5" strokeWidth={2} />}
      compact
    >
      {loading ? (
        <div className="p-8 text-center text-sm font-medium text-slate-500">Loading…</div>
      ) : missing ? (
        <div className="p-8 text-center text-sm text-slate-600">
          That medication could not be found.
        </div>
      ) : (
        <AddMedicationModal
          isOpen
          layout="page"
          onClose={goHome}
          onSave={handleSave}
          onDelete={editing ? handleDelete : undefined}
          editingMedication={editingMedication}
          sessionOptions={slotDefinitions.map((slot) => slot.name)}
        />
      )}
    </AppFormPage>
  );
}
