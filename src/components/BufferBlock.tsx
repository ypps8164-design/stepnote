import React, { useState } from 'react';
import type { Step } from '../types/stepnote';
import { formatMinutesToInputTime, getBufferConflict } from '../utils/time';

interface BufferBlockProps {
  prevStep: Step;
  nextStep: Step;
  onSaveBuffer: (
    prevStepId: string,
    updates: { travelMode: string; travelAfterMin: number; bufferAfterMin: number }
  ) => void;
  onAutoShiftNextStep?: (nextStepId: string, newStartTime: string) => void;
}

const TRANSIT_MODES = ['步行', '地鐵', 'JR', '公車', '計程車'];

export const BufferBlock: React.FC<BufferBlockProps> = ({
  prevStep,
  nextStep,
  onSaveBuffer,
  onAutoShiftNextStep,
}) => {
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState(prevStep.travelMode || '地鐵');
  const [travelMin, setTravelMin] = useState(String(prevStep.travelAfterMin || 0));
  const [bufferMin, setBufferMin] = useState(String(prevStep.bufferAfterMin || 0));

  const conflict = getBufferConflict(prevStep, nextStep);
  const hasTransitOrBuffer = (prevStep.travelAfterMin || 0) > 0 || (prevStep.bufferAfterMin || 0) > 0;

  const openEditor = () => {
    setMode(prevStep.travelMode || '地鐵');
    setTravelMin(String(prevStep.travelAfterMin || 0));
    setBufferMin(String(prevStep.bufferAfterMin || 0));
    setEditing(true);
  };

  const handleSave = () => {
    const t = Math.max(0, Number.parseInt(travelMin, 10) || 0);
    const b = Math.max(0, Number.parseInt(bufferMin, 10) || 0);
    onSaveBuffer(prevStep.id, {
      travelMode: mode.trim() || '移動',
      travelAfterMin: t,
      bufferAfterMin: b,
    });
    setEditing(false);
  };

  return (
    <div className="flex items-stretch gap-3 my-1.5">
      {/* 左側虛線時間軸連接線 */}
      <div className="w-[54px] shrink-0 flex justify-end pr-2">
        <div className="w-px border-l border-dashed border-[#A3A3A3] min-h-[28px]" />
      </div>

      {/* 步間留白主區塊 */}
      <div className="flex-1 min-w-0">
        {!editing ? (
          <button
            type="button"
            id={`buffer-block-${prevStep.id}`}
            onClick={openEditor}
            className="w-full text-left px-3 py-2 border border-dashed border-[#A3A3A3] bg-[#FAF9F6] hover:bg-white hover:border-[#1A1A1A] transition-colors flex flex-wrap items-center justify-between gap-2 cursor-pointer"
          >
            <span className="text-[12px] text-[#666666] num-tabular">
              {hasTransitOrBuffer ? (
                <>
                  {prevStep.travelMode || '移動'} {prevStep.travelAfterMin} 分
                  {prevStep.bufferAfterMin > 0 ? ` ＋ 緩衝 ${prevStep.bufferAfterMin} 分` : ''}
                </>
              ) : (
                <span className="text-[#A3A3A3]">＋ 點擊填入交通移動與步間緩衝</span>
              )}
            </span>

            {conflict.hasConflict && (
              <span className="inline-flex items-center px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] font-medium num-tabular">
                ! 時間過緊（差 {conflict.shortfallMin} 分）
              </span>
            )}
          </button>
        ) : (
          <div className="p-3 border border-dashed border-[#1A1A1A] bg-white space-y-2.5 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#1A1A1A]">
                步間留白設定（交通與緩衝）
              </span>
              {conflict.hasConflict && (
                <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] num-tabular">
                  ! 時間過緊（差 {conflict.shortfallMin} 分）
                </span>
              )}
            </div>

            {/* 移動方式快選 */}
            <div className="flex flex-wrap gap-1.5">
              {TRANSIT_MODES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMode(preset)}
                  className={`px-2 py-1 text-[11px] border cursor-pointer ${
                    mode === preset
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-white text-[#666666] border-[#E2E2DF] hover:border-[#1A1A1A]'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <input
                type="text"
                aria-label="自訂移動方式"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                placeholder="自訂方式"
                className="w-20 px-2 py-1 text-[11px] bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none"
              />
            </div>

            {/* 時間輸入 */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#666666] mb-1">
                  移動時間（分）
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={travelMin}
                  onChange={(e) => setTravelMin(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[13px] num-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#666666] mb-1">
                  緩衝留白（分）
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={bufferMin}
                  onChange={(e) => setBufferMin(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[13px] num-tabular"
                />
              </div>
            </div>

            {conflict.hasConflict && onAutoShiftNextStep && conflict.earliestNextMin < 1440 && (
              <button
                type="button"
                onClick={() => {
                  onAutoShiftNextStep(
                    nextStep.id,
                    formatMinutesToInputTime(conflict.earliestNextMin)
                  );
                  setEditing(false);
                }}
                className="w-full py-1.5 px-2.5 bg-[#FAF9F6] border border-[#1A1A1A] text-[#1A1A1A] text-[12px] hover:bg-white cursor-pointer num-tabular"
              >
                一鍵將下一站「{nextStep.title}」順延至 {conflict.earliestNextTime}
              </button>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1 border border-[#E2E2DF] text-[12px] text-[#666666] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-3 py-1 bg-[#1A1A1A] text-white text-[12px] font-medium cursor-pointer"
              >
                套用
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
