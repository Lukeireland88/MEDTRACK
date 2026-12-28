import { useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import {
  MEDICATION_ICON_OPTIONS,
  medicationIconComponent,
  type MedicationIconKey,
} from '../utils/medicationIcons';
import Modal from './ui/Modal';

const QUICK_ICON_KEYS: MedicationIconKey[] = ['pill', 'capsule', 'droplet'];

const tileClass = (selected: boolean) =>
  `flex min-h-[3.35rem] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-center touch-manipulation transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
    selected
      ? 'border-brand-500 bg-brand-50 text-brand-800 shadow-sm ring-1 ring-brand-400/40'
      : 'border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50/40'
  }`;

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
  const otherSelected = !QUICK_ICON_KEYS.includes(value);

  return (
    <>
      <div className="grid max-w-sm grid-cols-4 gap-1.5" role="group" aria-label="Medication icon">
        {QUICK_ICON_KEYS.map((key) => {
          const option = MEDICATION_ICON_OPTIONS.find((item) => item.key === key);
          if (!option) return null;
          const Icon = option.Icon;
          const isSelected = value === key;
          const label = key === 'droplet' ? 'Liquid' : option.label;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={tileClass(isSelected)}
              aria-pressed={isSelected}
              aria-label={label}
            >
              <Icon className={`h-4 w-4 ${isSelected ? 'text-brand-700' : 'text-slate-700'}`} aria-hidden />
              <span className="text-[10px] font-semibold leading-tight">{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className={tileClass(otherSelected)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-pressed={otherSelected}
          aria-label={
            otherSelected
              ? `Medication icon: ${selected?.label ?? 'Other'}. Change icon`
              : 'Other icons'
          }
        >
          {otherSelected ? (
            <SelectedIcon
              className="h-4 w-4 text-brand-700"
              aria-hidden
            />
          ) : (
            <MoreHorizontal className="h-4 w-4 text-slate-700" aria-hidden />
          )}
          <span className="line-clamp-2 text-[10px] font-semibold leading-tight">
            {otherSelected ? selected?.label ?? 'Other' : 'Other'}
          </span>
        </button>
      </div>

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
                    className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50 text-brand-900 ring-2 ring-brand-500/40'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-brand-50/50'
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
