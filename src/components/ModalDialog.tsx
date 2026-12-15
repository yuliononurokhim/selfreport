import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SNAPPY_EASE, SPRING_TACTILE } from './MotionPrimitives';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';
export type ModalTone = 'navy' | 'blue' | 'emerald' | 'amber' | 'rose';

const SIZE_CLASS_MAP: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

const HEADER_ICON_TONE_MAP: Record<ModalTone, string> = {
  navy: 'bg-gradient-to-br from-[#0b122b] to-[#242168] text-white',
  blue: 'bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white',
  emerald: 'bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white',
  amber: 'bg-gradient-to-br from-[#ff8800] to-[#d9480f] text-white',
  rose: 'bg-gradient-to-br from-[#e11d48] to-[#be123c] text-white',
};

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: ModalTone;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  tone = 'blue',
  size = 'md',
  closeOnBackdrop = true,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const titleId = React.useId();
  const subtitleId = React.useId();

  const dialog = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={subtitle ? subtitleId : undefined}
        >
          {/* Dimmed & Blurred Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SNAPPY_EASE }}
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
            className="fixed inset-0 bg-[#0b122b]/65 backdrop-blur-sm"
          />

          {/* Centered Modal Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING_TACTILE}
            className={`relative z-10 w-full ${SIZE_CLASS_MAP[size]} bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_64px_-16px_rgba(11,18,43,0.45)] overflow-hidden flex flex-col max-h-[92vh]`}
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#f8faff] border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                {icon && (
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${HEADER_ICON_TONE_MAP[tone]}`}
                  >
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <h3
                    id={titleId}
                    className="text-base sm:text-lg font-display font-extrabold text-[#0d1636] leading-snug truncate"
                  >
                    {title}
                  </h3>
                  {subtitle && (
                    <p
                      id={subtitleId}
                      className="text-xs text-slate-500 mt-0.5 leading-snug"
                    >
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                aria-label="Tutup jendela dialog"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 overflow-y-auto flex-1">{children}</div>

            {/* Optional Footer */}
            {footer && (
              <div className="px-6 py-4 bg-[#f8faff] border-t border-slate-200/80 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  // Portal ke <body> agar `position: fixed` tidak dijebak oleh animasi
  // transform/overflow pada workspace. Modal tidak lagi tertutup konten halaman.
  if (typeof document === 'undefined') return dialog;
  return createPortal(dialog, document.body);
};

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ModalTone;
  icon?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'blue',
  icon,
}) => {
  const confirmButtonClass =
    tone === 'rose'
      ? 'bg-gradient-to-r from-[#e11d48] to-[#be123c] text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.5)]'
      : tone === 'emerald'
      ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white shadow-[0_8px_18px_-6px_rgba(22,184,100,0.5)]'
      : tone === 'amber'
      ? 'bg-gradient-to-r from-[#ff8800] to-[#d9480f] text-white shadow-[0_8px_18px_-6px_rgba(242,100,12,0.5)]'
      : 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)]';

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      icon={icon}
      tone={tone}
      size="sm"
      footer={
        <>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            {cancelLabel}
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`btn-sheen px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${confirmButtonClass}`}
          >
            {confirmLabel}
          </motion.button>
        </>
      }
    >
      <div className="text-sm text-slate-700 leading-relaxed">{description}</div>
    </ModalDialog>
  );
};
