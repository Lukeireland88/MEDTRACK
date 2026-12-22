import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import {
  MEDICATION_ICON_OPTIONS,
  medicationIconComponent,
  type MedicationIconKey,
} from '../utils/medicationIcons';
import Modal from './ui/Modal';

export default function MedicationIconPicker({
  value,
  onChange,
  onOpenChange,
}: {
  value: MedicationIconKey;
  onChange: (icon: MedicationIconKey) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);

  const setPickerOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const selected = MEDICATION_ICON_OPTIONS.find((option) => option.key === value);
  const SelectedIcon = medicationIconComponent(value);

  return (
    <>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="inline-flex min-h-10 w-full items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Medication icon: ${selected?.label ?? 'Pill'}. Change icon`}
      >
        <SelectedIcon className="h-5 w-5 shrink-0 text-slate-600" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium">{selected?.label ?? 'Pill'}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <Modal
            isOpen={open}
            onClose={() => setPickerOpen(false)}
            title="Choose an icon"
            description="Shown next to the name on the tracker."
            size="md"
            zIndexClass="z-[70]"
          >
            <div className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-5 sm:p-5">
              {MEDICATION_ICON_OPTIONS.map(({ key, label, Icon }) => {
                const isSelected = value === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange(key);
                      setPickerOpen(false);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-center transition-colors ${
                      isSelected
                        ? 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-500/40'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                    title={label}
                    aria-pressed={isSelected}
                    aria-label={label}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    <span className="line-clamp-2 text-[10px] font-medium leading-tight sm:text-xs">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </Modal>,
          document.body
        )}
    </>
  );
}
