import { ArrowRight, CalendarDays, Check } from 'lucide-react';
import React, { useState } from 'react';
import type { Step, Trip } from '../types/stepnote';
import { getDayDateLabel } from '../utils/time';
import { MobileModalSheet } from './MobileModalSheet';

interface MoveStepDayModalProps {
  open: boolean;
  trip: Trip;
  currentDayNumber: number;
  step: Step | null;
  onClose: () => void;
  onConfirmMove: (targetDayNumber: number, updatedStep: Step, jumpToTargetDay: boolean) => void;
}

export const MoveStepDayModal: React.FC<MoveStepDayModalProps> = (props) => {
  if (!props.open || !props.step) return null;
  return <MoveStepDayInner {...props} step={props.step} />;
};

const MoveStepDayInner: React.FC<Omit<MoveStepDayModalProps, 'step'> & { step: Step }> = ({
  trip,
  currentDayNumber,
  step,
  onClose,
  onConfirmMove,
}) => {
  const otherDays = trip.days.filter((d) => d.dayNumber !== currentDayNumber);
  const [targetDayNumber, setTargetDayNumber] = useState<number>(
    otherDays[0]?.dayNumber ?? currentDayNumber
  );
  const [startTimeDraft, setStartTimeDraft] = useState<string>(step.startTime || '09:00');
  const [jumpToTargetDay, setJumpToTargetDay] = useState<boolean>(true);

  const isBackup = step.status === 'backup';

  const handleConfirm = () => {
    if (targetDayNumber === currentDayNumber) {
      onClose();
      return;
    }
    const nextStep: Step = isBackup
      ? step
      : {
          ...step,
          startTime: startTimeDraft || step.startTime || '09:00',
        };
    onConfirmMove(targetDayNumber, nextStep, jumpToTargetDay);
    onClose();
  };

  const footerContent = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onClose}
        className="py-2.5 px-4 rounded-lg bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[#666666] hover:text-[#1A1A1A] text-[13px] cursor-pointer"
      >
        取消
      </button>
      <button
        type="button"
        id="btn-confirm-move-day"
        disabled={targetDayNumber === currentDayNumber}
        onClick={handleConfirm}
        className="flex-1 py-2.5 px-4 rounded-lg bg-[#1A1A1A] text-white text-[13px] font-semibold hover:bg-[#333333] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <span>確認轉移至 Day {targetDayNumber}</span>
        <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
      </button>
    </div>
  );

  return (
    <MobileModalSheet
      titleId="move-step-day-title"
      title="將行程轉移至其他天"
      eyebrow={`Day ${currentDayNumber} → 選擇目標天數`}
      onClose={onClose}
      footer={footerContent}
    >
      <div className="space-y-4">
        {/* 欲轉移之行程摘要 */}
        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className={`px-1.5 py-0.5 text-[10px] font-medium ${
                  isBackup
                    ? 'border border-dashed border-[#A3A3A3] bg-white text-[#666666]'
                    : 'bg-[#1A1A1A] text-white'
                }`}
              >
                {isBackup ? '○ 備案' : '● 必去'}
              </span>
              {!isBackup && (
                <span className="text-[11.5px] text-[#666666] num-tabular">
                  原定 {step.startTime} · 停留 {step.durationMin} 分
                </span>
              )}
            </div>
            <p className="text-[14px] font-semibold text-[#1A1A1A] truncate">{step.title}</p>
          </div>
          <CalendarDays className="w-4 h-4 text-[#666666] shrink-0" strokeWidth={1.6} />
        </div>

        {/* 目標天數清單 */}
        <div>
          <span className="block text-[12px] font-medium text-[#666666] mb-2">
            選擇要轉移前往的天數（地點、備註與花費將完整保留）
          </span>
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
            {trip.days.map((day) => {
              const isCurrent = day.dayNumber === currentDayNumber;
              const isSelected = day.dayNumber === targetDayNumber && !isCurrent;
              const mustCount = day.steps.filter((s) => s.status === 'must').length;
              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  id={`btn-select-target-day-${day.dayNumber}`}
                  disabled={isCurrent}
                  onClick={() => setTargetDayNumber(day.dayNumber)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#FAF9F6] border-[#E2E2DF] text-[#A3A3A3] cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white cursor-pointer'
                        : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 num-tabular">
                      <span className="text-[13.5px] font-semibold">Day {day.dayNumber}</span>
                      <span
                        className={`text-[11.5px] ${
                          isSelected ? 'text-white/75' : 'text-[#666666]'
                        }`}
                      >
                        {getDayDateLabel(trip.startDate, day.dayNumber)}
                      </span>
                    </div>
                    {day.subtitle && (
                      <p
                        className={`text-[11.5px] truncate mt-0.5 ${
                          isSelected ? 'text-white/80' : 'text-[#666666]'
                        }`}
                      >
                        {day.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5 num-tabular">
                    {isCurrent ? (
                      <span className="text-[11px] px-2 py-0.5 bg-white border border-[#E2E2DF] text-[#A3A3A3]">
                        目前所在
                      </span>
                    ) : (
                      <>
                        <span
                          className={`text-[11px] ${
                            isSelected ? 'text-white/80' : 'text-[#666666]'
                          }`}
                        >
                          已排 {mustCount} 站
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.2} />}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 必去行程可順手微調開始時間 */}
        {!isBackup && (
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <label
                htmlFor="input-move-day-start-time"
                className="block text-[12.5px] font-medium text-[#1A1A1A]"
              >
                調整開始時間（選填）
              </label>
              <p className="text-[11px] text-[#666666] mt-0.5">
                轉移後將依此時間自動排入 Day {targetDayNumber} 時間軸
              </p>
            </div>
            <input
              id="input-move-day-start-time"
              type="time"
              value={startTimeDraft}
              onChange={(e) => setStartTimeDraft(e.target.value)}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13.5px] text-[#1A1A1A] num-tabular"
            />
          </div>
        )}

        {/* 轉移後是否切換至目標天數 */}
        <label className="flex items-center gap-2 text-[12.5px] text-[#1A1A1A] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={jumpToTargetDay}
            onChange={(e) => setJumpToTargetDay(e.target.checked)}
            className="w-4 h-4 accent-[#1A1A1A] cursor-pointer"
          />
          <span>轉移完成後立即切換檢視 Day {targetDayNumber}</span>
        </label>
      </div>
    </MobileModalSheet>
  );
};
