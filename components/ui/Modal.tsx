'use client';

import { useLayoutEffect, type ReactNode } from 'react';
import { useFocusTrap } from './useFocusTrap';
import { XIcon } from '@phosphor-icons/react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  label: string;
  title?: ReactNode;
  subtitle?: ReactNode;
  maxWidth?: string;
  closeLabel?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  label,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  closeLabel = 'Close dialog',
  children,
}: ModalProps) {
  const ref = useFocusTrap<HTMLDialogElement>(open);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => dialog.close();
  }, [open, ref]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      onKeyDown={event => {
        if (event.key === 'Escape' && (event.target as HTMLElement).matches('input[type="search"]')) {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className={`sheet w-[calc(100%-1.5rem)] ${maxWidth} font-sans`}
    >
      <div className="flex max-h-[90dvh] flex-col p-5 sm:p-7">
        <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl font-semibold tracking-tight">{title || label}</h2>
            {subtitle && <p className="mt-1 text-sm text-neutral-600 [overflow-wrap:anywhere]">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="icon-button -mr-2">
            <XIcon size={20} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-1 py-1 -mx-1">
          {children}
        </div>
      </div>
    </dialog>
  );
}
