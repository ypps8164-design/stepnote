import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Feather,
  MapPin,
  Pencil,
  ShoppingBag,
  TrainFront,
  Utensils,
} from 'lucide-react';
import React from 'react';
import { STEP_CATEGORY_META, type Step, type StepCategory } from '../types/stepnote';
import { formatMoney } from '../utils/settlement';
import { getStepEndTimeDisplay, resolveGoogleMapsUrl } from '../utils/time';

interface StepCardProps {
  step: Step;
  tripCurrency: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveDay?: () => void;
  onWriteJournal?: () => void;
  onEdit: () => void;
}

export const CategoryIcon: React.FC<{ category: StepCategory; className?: string }> = ({
  category,
  className = 'w-3.5 h-3.5',
}) => {
  switch (category) {
    case 'food':
      return <Utensils className={className} strokeWidth={1.6} />;
    case 'transit':
      return <TrainFront className={className} strokeWidth={1.6} />;
    case 'shop':
      return <ShoppingBag className={className} strokeWidth={1.6} />;
    case 'spot':
    default:
      return <MapPin className={className} strokeWidth={1.6} />;
  }
};

export const StepCard: React.FC<StepCardProps> = ({
  step,
  tripCurrency,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onMoveDay,
  onWriteJournal,
  onEdit,
}) => {
  const endTime = getStepEndTimeDisplay(step);
  const navUrl = resolveGoogleMapsUrl(step.title, step.mapUrl);

  const exp = step.expense;
  const expCurrency = exp?.currency || tripCurrency;
  const hasActual = Boolean(exp && exp.actualAmount && exp.actualAmount > 0);
  const hasEstimated = Boolean(exp && exp.estimatedAmount && exp.estimatedAmount > 0);

  return (
    <div id={`step-card-${step.id}`} className="flex items-stretch gap-3">
      {/* 左側時間欄 */}
      <div className="w-[54px] shrink-0 flex flex-col items-end pt-1 num-tabular select-none">
        <span className="text-[14px] font-semibold text-[#1A1A1A] leading-none">
          {step.startTime}
        </span>
        <div className="flex-1 w-px border-l border-[#E2E2DF] my-1.5 mr-2" />
        <span className="text-[12px] text-[#666666] leading-none pb-1">
          {endTime}
        </span>
      </div>

      {/* 右側主行程卡片 */}
      <article className="flex-1 min-w-0 bg-white border border-[#E2E2DF] p-3.5 transition-colors hover:border-[#1A1A1A]/60">
        {/* 頂部類型圖示與必去實心標籤 */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1 text-[12px] text-[#666666]">
            <CategoryIcon category={step.category} className="w-3.5 h-3.5 text-[#1A1A1A]" />
            {STEP_CATEGORY_META[step.category].label}
          </span>

          <span className="inline-flex items-center px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] font-medium tracking-wide">
            ● 必去
          </span>
        </div>

        {/* 地點名稱與備註 */}
        <h3 className="text-[15px] font-semibold text-[#1A1A1A] leading-snug break-words">
          {step.title}
        </h3>
        {step.memo && (
          <p className="text-[13px] text-[#666666] leading-relaxed mt-1 break-words">
            {step.memo}
          </p>
        )}

        {/* 快捷動作列 */}
        <div className="mt-3 pt-2.5 border-t border-[#E2E2DF] flex flex-wrap items-center justify-between gap-y-2 gap-x-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* 停留時間標籤 */}
            <span className="inline-flex items-center px-2 py-0.5 bg-[#FAF9F6] border border-[#E2E2DF] text-[11px] text-[#666666] num-tabular">
              {step.durationMin} 分
            </span>

            {/* 花費標籤 */}
            {hasActual ? (
              <span className="inline-flex items-center px-2 py-0.5 bg-[#FAF9F6] border border-[#1A1A1A] text-[11px] font-medium text-[#1A1A1A] num-tabular">
                {formatMoney(exp!.actualAmount!, expCurrency)}
              </span>
            ) : hasEstimated ? (
              <span className="inline-flex items-center px-2 py-0.5 bg-white border border-dashed border-[#A3A3A3] text-[11px] text-[#666666] num-tabular">
                預估 {formatMoney(exp!.estimatedAmount!, expCurrency)}
              </span>
            ) : null}

            {/* 導航按鈕 */}
            <a
              href={navUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A] transition-colors"
            >
              導航
              <ArrowUpRight className="w-3 h-3" strokeWidth={1.6} />
            </a>
          </div>

          {/* 排序、寫手札、跨日轉移與編輯按鈕 */}
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              aria-label={`將 ${step.title} 上移`}
              title="與上一站互換時段"
              disabled={!canMoveUp}
              onClick={onMoveUp}
              className="p-1 border border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-30 disabled:hover:border-[#E2E2DF] cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label={`將 ${step.title} 下移`}
              title="與下一站互換時段"
              disabled={!canMoveDown}
              onClick={onMoveDown}
              className="p-1 border border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-30 disabled:hover:border-[#E2E2DF] cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
            {onWriteJournal && (
              <button
                type="button"
                id={`btn-write-journal-${step.id}`}
                aria-label={`為 ${step.title} 寫心情手札`}
                title="帶入此景點寫心情手札"
                onClick={onWriteJournal}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A] cursor-pointer"
              >
                <Feather className="w-3 h-3" strokeWidth={1.6} />
                手札
              </button>
            )}
            {onMoveDay && (
              <button
                type="button"
                id={`btn-move-day-${step.id}`}
                aria-label={`將 ${step.title} 轉移至其他天`}
                title="轉移至其他天"
                onClick={onMoveDay}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A] cursor-pointer"
              >
                <CalendarDays className="w-3 h-3" strokeWidth={1.6} />
                改天
              </button>
            )}
            <button
              type="button"
              aria-label={`編輯 ${step.title}`}
              onClick={onEdit}
              className="inline-flex items-center gap-1 px-2 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A] cursor-pointer"
            >
              <Pencil className="w-3 h-3" strokeWidth={1.6} />
              編輯
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};
