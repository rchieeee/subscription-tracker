'use client';

import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useFocusTrap } from './useFocusTrap';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  variant?: 'danger' | 'warning';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/40 p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-dialog-in w-full max-w-md rounded-lg border border-[#E6E4DD] bg-white p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              aria-hidden="true"
              className={`flex size-9 shrink-0 items-center justify-center rounded-md border ${
                isDanger
                  ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              <AlertTriangle className="size-4" />
            </div>
            <div>
              <h3
                id="confirm-dialog-title"
                className="text-balance text-base font-semibold text-[#141413]"
              >
                {title}
              </h3>
              <p
                id="confirm-dialog-desc"
                className="mt-1.5 text-pretty text-sm leading-relaxed text-[#57554E]"
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-[#65625B] transition-colors duration-150 hover:bg-[#F2F1EC] hover:text-[#141413] disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border border-[#D5D2C9] bg-white px-3.5 py-2 text-sm font-medium text-[#141413] transition-colors duration-150 hover:bg-[#F2F1EC] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-md px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 disabled:opacity-60 ${
              isDanger
                ? 'bg-[#BE123C] hover:bg-[#9F1239]'
                : 'bg-[#B45309] hover:bg-[#92400E]'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
