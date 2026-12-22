import Modal from './ui/Modal';
import Button from './ui/Button';
import ObservationActionGrid from './ObservationActionGrid';
import type { ObservationActionId } from '../utils/observationActions';

interface AddLogPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPick: (id: ObservationActionId) => void;
  layout?: 'dialog' | 'page';
}

export default function AddLogPickerModal({
  isOpen,
  onClose,
  onPick,
  layout = 'dialog',
}: AddLogPickerModalProps) {
  if (layout === 'page') {
    return (
      <div className="app-shell-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
        <ObservationActionGrid onPick={onPick} />
      </div>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Observations"
      description="What would you like to record?"
      size="lg"
      footer={
        <div className="flex justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="p-4 sm:p-5">
        <ObservationActionGrid onPick={onPick} />
      </div>
    </Modal>
  );
}
