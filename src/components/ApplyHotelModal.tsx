import { Building2, Check, CopyCheck } from 'lucide-react';
import React, { useState } from 'react';
import type { Trip } from '../types/stepnote';
import { getDayDateLabel, type HotelInfoPayload } from '../utils/time';
import { MobileModalSheet } from './MobileModalSheet';

interface ApplyHotelModalProps {
  open: boolean;
  trip: Trip;
  sourceDayNumber: number;
  hotel: HotelInfoPayload | null;
  onClose: () => void;
  onConfirmApply: (targetDayNumbers: number[], hotel: HotelInfoPayload) => void;
}

export const ApplyHotelModal: React.FC<ApplyHotelModalProps> = (props) => {
  if (!props.open || !props.hotel) return null;
  return <ApplyHotelInner {...props} hotel={props.hotel} />;
};

const ApplyHotelInner: React.FC<
  Omit<ApplyHotelModalProps, 'hotel'> & { hotel: HotelInfoPayload }
> = ({ trip, sourceDayNumber, hotel, onClose, onConfirmApply }) => {
  const totalDays = trip.days.length;
  const otherDayNumbers = trip.days
    .filter((d) => d.dayNumber !== sourceDayNumber)
    .map((d) => d.dayNumber);

  // 預設預選「從明天起連住至回程前一晚」（若已是倒數第 2 天以後，則預選下一個尚未填寫的天數）
  const consecutiveBeforeReturn = otherDayNumbers.filter(
    (num) => num > sourceDayNumber && num < totalDays
  );
  const followingDays = otherDayNumbers.filter((num) => num > sourceDayNumber);

  const [selectedDays, setSelectedDays] = useState<number[]>(() => {
    if (consecutiveBeforeReturn.length > 0) return consecutiveBeforeReturn;
    if (followingDays.length > 0) return [followingDays[0]];
    return otherDayNumbers.slice(0, 1);
  });

  const toggleDay = (dayNum: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayNum) ? prev.filter((n) => n !== dayNum) : [...prev, dayNum].sort((a, b) => a - b)
    );
  };

  const handleConfirm = () => {
    if (selectedDays.length === 0) return;
    onConfirmApply(selectedDays, hotel);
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
        id="btn-confirm-apply-hotel"
        disabled={selectedDays.length === 0}
        onClick={handleConfirm}
        className="flex-1 py-2.5 px-4 rounded-lg bg-[#1A1A1A] text-white text-[13px] font-semibold hover:bg-[#333333] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer num-tabular"
      >
        <CopyCheck className="w-3.5 h-3.5" strokeWidth={1.9} />
        <span>
          {selectedDays.length > 0
            ? `套用住宿至 ${selectedDays.length} 天`
            : '請勾選要套用的天數'}
        </span>
      </button>
    </div>
  );

  return (
    <MobileModalSheet
      titleId="apply-hotel-modal-title"
      title="將住宿地點套用至其他天"
      eyebrow={`Day ${sourceDayNumber} 住宿連住設定`}
      onClose={onClose}
      footer={footerContent}
    >
      <div className="space-y-4">
        {/* 來源住宿摘要卡片 */}
        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <span className="inline-block px-1.5 py-0.5 bg-[#1A1A1A] text-white text-[10px] font-medium mb-1 num-tabular">
              Day {sourceDayNumber} 今晚住宿
            </span>
            <p className="text-[14px] font-semibold text-[#1A1A1A] break-words">
              {hotel.hotelName}
            </p>
            {hotel.checkInOut && (
              <p className="text-[11.5px] text-[#666666] mt-0.5 num-tabular">
                {hotel.checkInOut}
              </p>
            )}
          </div>
          <Building2 className="w-4 h-4 text-[#666666] shrink-0 mt-1" strokeWidth={1.6} />
        </div>

        {/* 快捷連住選取按鈕列 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#666666]">
              勾選要套用同一間住宿的夜晚
            </span>
            {selectedDays.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDays([])}
                className="text-[11px] text-[#666666] hover:text-[#1A1A1A] underline cursor-pointer"
              >
                清除重選
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {consecutiveBeforeReturn.length > 0 && (
              <button
                type="button"
                id="btn-preset-before-return"
                onClick={() => setSelectedDays(consecutiveBeforeReturn)}
                className="px-2.5 py-1 rounded-md border border-[#E2E2DF] hover:border-[#1A1A1A] bg-[#FAF9F6] text-[11.5px] text-[#1A1A1A] cursor-pointer"
              >
                連住至回程前一晚（Day {consecutiveBeforeReturn[0]}
                {consecutiveBeforeReturn.length > 1
                  ? `–${consecutiveBeforeReturn[consecutiveBeforeReturn.length - 1]}`
                  : ''}
                ）
              </button>
            )}
            {followingDays.length > 1 && (
              <button
                type="button"
                id="btn-preset-following-days"
                onClick={() => setSelectedDays(followingDays)}
                className="px-2.5 py-1 rounded-md border border-[#E2E2DF] hover:border-[#1A1A1A] bg-[#FAF9F6] text-[11.5px] text-[#1A1A1A] cursor-pointer"
              >
                後續所有天
              </button>
            )}
            <button
              type="button"
              id="btn-preset-all-other-days"
              onClick={() => setSelectedDays(otherDayNumbers)}
              className="px-2.5 py-1 rounded-md border border-[#E2E2DF] hover:border-[#1A1A1A] bg-[#FAF9F6] text-[11.5px] text-[#1A1A1A] cursor-pointer"
            >
              全選其他天
            </button>
          </div>
        </div>

        {/* 各天清單（可複選） */}
        <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
          {trip.days.map((day) => {
            const isSource = day.dayNumber === sourceDayNumber;
            const isChecked = selectedDays.includes(day.dayNumber);
            const existingHotel = day.note.hotelName.trim();
            const isSameHotel = existingHotel && existingHotel === hotel.hotelName.trim();
            const isLastDay = day.dayNumber === totalDays && totalDays > 1;

            return (
              <button
                key={day.dayNumber}
                type="button"
                id={`btn-apply-hotel-day-${day.dayNumber}`}
                disabled={isSource}
                onClick={() => toggleDay(day.dayNumber)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                  isSource
                    ? 'bg-[#FAF9F6] border-[#E2E2DF] text-[#A3A3A3] cursor-not-allowed'
                    : isChecked
                      ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white cursor-pointer'
                      : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {!isSource && (
                    <span
                      className={`w-4 h-4 shrink-0 border flex items-center justify-center ${
                        isChecked
                          ? 'bg-white border-white text-[#1A1A1A]'
                          : 'bg-white border-[#1A1A1A]'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    </span>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 num-tabular">
                      <span className="text-[13.5px] font-semibold">Day {day.dayNumber}</span>
                      <span
                        className={`text-[11.5px] ${
                          isChecked ? 'text-white/75' : 'text-[#666666]'
                        }`}
                      >
                        {getDayDateLabel(trip.startDate, day.dayNumber)}
                      </span>
                      {isLastDay && !isSource && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded border ${
                            isChecked
                              ? 'border-white/40 text-white/85'
                              : 'border-[#E2E2DF] text-[#666666]'
                          }`}
                        >
                          最後一天
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-[11.5px] truncate mt-0.5 ${
                        isSource
                          ? 'text-[#A3A3A3]'
                          : isChecked
                            ? 'text-white/80'
                            : existingHotel
                              ? 'text-[#666666]'
                              : 'text-[#A3A3A3]'
                      }`}
                    >
                      {isSource
                        ? `目前所在：${hotel.hotelName}`
                        : isSameHotel
                          ? `✓ 已是同一間住宿`
                          : existingHotel
                            ? `原已填：${existingHotel}（勾選將覆蓋）`
                            : '尚未填寫住宿'}
                    </p>
                  </div>
                </div>

                {isSource && (
                  <span className="shrink-0 text-[11px] px-2 py-0.5 bg-white border border-[#E2E2DF] text-[#A3A3A3]">
                    來源天
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-[11.5px] text-[#666666]">
          套用時僅會更新所選天數的「今晚住宿、入住退房時間與地圖連結」，各天原有的行程與必備提醒皆會完整保留。
        </p>
      </div>
    </MobileModalSheet>
  );
};
