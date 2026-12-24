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
const TRAVEL_PRESET_MINS = [10, 15, 20, 30, 45];
const BUFFER_PRESET_MINS = [0, 10, 15, 30];

export const BufferBlock: React.FC<BufferBlockProps> = ({
  prevStep,
  nextStep,
  onSaveBuffer,
  onAutoShiftNextStep,
}) => {
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState(prevStep.travelMode || '地鐵');
  const [showCustomMode, setShowCustomMode] = useState(
    () => Boolean(prevStep.travelMode && !TRANSIT_MODES.includes(prevStep.travelMode))
  );
  const [travelMin, setTravelMin] = useState(String(prevStep.travelAfterMin || 0));
  const [bufferMin, setBufferMin] = useState(String(prevStep.bufferAfterMin || 0));

  const conflict = getBufferConflict(prevStep, nextStep);
  const hasTransitOrBuffer = (prevStep.travelAfterMin || 0) > 0 || (prevStep.bufferAfterMin || 0) > 0;

  const openEditor = () => {
    const initialMode = prevStep.travelMode || '地鐵';
    setMode(initialMode);
    setShowCustomMode(!TRANSIT_MODES.includes(initialMode));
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
                <span className="text-[#A3A3A3]">＋ 點擊點選交通移動與步間緩衝</span>
              )}
            </span>

            {conflict.hasConflict && (
              <span className="inline-flex items-center px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] font-medium num-tabular">
                ! 時間過緊（差 {conflict.shortfallMin} 分）
              </span>
            )}
          </button>
        ) : (
          <div className="p-3.5 border border-dashed border-[#1A1A1A] bg-white space-y-3 animate-fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#1A1A1A]">
                步間留白設定（點選即套用，免打字）
              </span>
              {conflict.hasConflict && (
                <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] num-tabular">
                  ! 時間過緊（差 {conflict.shortfallMin} 分）
                </span>
              )}
            </div>

            {/* 移動方式點選（移除原本擠在旁邊看不見字的極窄輸入框，改為按「自訂」才展開全寬輸入框） */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {TRANSIT_MODES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setMode(preset);
                      setShowCustomMode(false);
                    }}
                    className={`px-2.5 py-1.5 text-[12px] border cursor-pointer ${
                      !showCustomMode && mode === preset
                        ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] font-medium'
                        : 'bg-[#FAF9F6] text-[#666666] border-[#E2E2DF] hover:border-[#1A1A1A]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomMode(true);
                    if (TRANSIT_MODES.includes(mode)) setMode('');
                  }}
                  className={`px-2.5 py-1.5 text-[12px] border cursor-pointer ${
                    showCustomMode
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] font-medium'
                      : 'bg-white text-[#666666] border-dashed border-[#A3A3A3] hover:border-[#1A1A1A]'
                  }`}
                >
                  自訂方式
                </button>
              </div>

              {showCustomMode && (
                <input
                  type="text"
                  enterKeyHint="done"
                  aria-label="自訂移動方式"
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  placeholder="輸入移動方式（例如：新幹線、渡輪、包車）"
                  className="w-full px-3 py-2 bg-white border border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                />
              )}
            </div>

            {/* 移動時間：快選按鈕 ＋ 清楚數字框 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#666666]">
                  移動時間（分）
                </label>
                <div className="flex flex-wrap gap-1">
                  {TRAVEL_PRESET_MINS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTravelMin(String(m))}
                      className={`px-2 py-0.5 text-[11px] border num-tabular cursor-pointer ${
                        Number(travelMin) === m
                          ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                          : 'bg-[#FAF9F6] text-[#666666] border-[#E2E2DF]'
                      }`}
                    >
                      {m}分
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={0}
                max={600}
                value={travelMin}
                onChange={(e) => setTravelMin(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A] num-tabular"
              />
            </div>

            {/* 緩衝時間：快選按鈕 ＋ 清楚數字框 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#666666]">
                  緩衝留白（分）
                </label>
                <div className="flex flex-wrap gap-1">
                  {BUFFER_PRESET_MINS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBufferMin(String(m))}
                      className={`px-2 py-0.5 text-[11px] border num-tabular cursor-pointer ${
                        Number(bufferMin) === m
                          ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                          : 'bg-[#FAF9F6] text-[#666666] border-[#E2E2DF]'
                      }`}
                    >
                      {m}分
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={0}
                max={600}
                value={bufferMin}
                onChange={(e) => setBufferMin(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A] num-tabular"
              />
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
                className="w-full py-2 px-2.5 bg-[#FAF9F6] border border-[#1A1A1A] text-[#1A1A1A] text-[12px] hover:bg-white cursor-pointer num-tabular"
              >
                一鍵將下一站「{nextStep.title}」順延至 {conflict.earliestNextTime}
              </button>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3.5 py-1.5 border border-[#E2E2DF] bg-white text-[13px] text-[#666666] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-1.5 bg-[#1A1A1A] text-white text-[13px] font-medium cursor-pointer"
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
