import React from 'react';
import { useLockBodyScroll } from '../utils/mobileViewport';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  secondaryActionLabel?: string;
  onConfirm: () => void;
  onSecondaryAction?: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = '確認',
  cancelLabel = '取消',
  secondaryActionLabel,
  onConfirm,
  onSecondaryAction,
  onCancel,
}) => {
  useLockBodyScroll(open);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 px-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[400px] bg-white border border-[#1A1A1A] p-5 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="confirm-dialog-title"
          className="font-serif-jp text-[17px] font-semibold text-[#1A1A1A] mb-2"
        >
          {title}
        </h3>
        <p className="text-[14px] leading-relaxed text-[#666666] mb-5 whitespace-pre-line">
          {description}
        </p>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
          >
            {confirmLabel}
          </button>

          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="w-full py-2.5 px-4 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[14px] font-medium hover:bg-[#FAF9F6] transition-colors cursor-pointer"
            >
              {secondaryActionLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="w-full py-2 px-4 bg-white border border-[#E2E2DF] text-[#666666] text-[13px] hover:text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
