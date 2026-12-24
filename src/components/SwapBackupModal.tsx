import { ArrowLeftRight, Plus, X } from 'lucide-react';
import React from 'react';
import type { Step } from '../types/stepnote';
import { useLockBodyScroll } from '../utils/mobileViewport';

interface SwapBackupModalProps {
  open: boolean;
  backupStep: Step | null;
  mustSteps: Step[];
  onClose: () => void;
  onSwapWithMust: (backupId: string, targetMustId: string) => void;
  onInsertDirectly: (backupId: string) => void;
}

export const SwapBackupModal: React.FC<SwapBackupModalProps> = ({
  open,
  backupStep,
  mustSteps,
  onClose,
  onSwapWithMust,
  onInsertDirectly,
}) => {
  useLockBodyScroll(Boolean(open && backupStep));
  if (!open || !backupStep) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/45 sm:px-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-backup-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-white border-t sm:border border-[#1A1A1A] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:pb-5 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E2DF]">
          <div>
            <p className="text-[11px] text-[#666666]">將備案設為主行程</p>
            <h3 id="swap-backup-title" className="font-serif-jp text-[17px] font-semibold text-[#1A1A1A]">
              {backupStep.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="關閉備案切換視窗"
            onClick={onClose}
            className="p-1.5 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {mustSteps.length > 0 && (
          <div className="mt-4">
            <p className="text-[12px] text-[#666666] mb-2.5">
              選擇要替換掉當日哪一個「● 必去」行程（一鍵互換狀態與時段）：
            </p>
            <div className="max-h-[240px] overflow-y-auto space-y-2">
              {mustSteps.map((must) => (
                <button
                  key={must.id}
                  type="button"
                  onClick={() => {
                    onSwapWithMust(backupStep.id, must.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] hover:bg-white text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-[12px] font-semibold text-[#1A1A1A] num-tabular mr-2">
                      {must.startTime}
                    </span>
                    <span className="text-[14px] text-[#1A1A1A] font-medium">
                      {must.title}
                    </span>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 bg-white border border-[#1A1A1A] text-[#1A1A1A]">
                    <ArrowLeftRight className="w-3 h-3" strokeWidth={1.5} />
                    替換此站
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 pt-3.5 border-t border-[#E2E2DF] flex flex-col gap-2">
          <button
            type="button"
            id="btn-insert-backup-direct"
            onClick={() => {
              onInsertDirectly(backupStep.id);
              onClose();
            }}
            className="w-full py-2.5 px-4 bg-[#1A1A1A] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#333333] cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.6} />
            不替換現有行程，直接依時間插入時間軸
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 bg-white border border-[#E2E2DF] text-[#666666] text-[13px] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
};
