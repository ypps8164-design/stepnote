import React, { useMemo } from 'react';
import {
  JOURNAL_MOOD_META,
  STEP_CATEGORY_META,
  type JournalEntry,
  type Trip,
} from '../types/stepnote';
import { calculateTripSettlement, formatMoney } from '../utils/settlement';
import {
  formatTripDateRange,
  getBufferConflict,
  getDayDateLabel,
  getStepEndTimeDisplay,
} from '../utils/time';

interface PrintHandbookProps {
  trip: Trip;
  journals?: JournalEntry[];
  includeJournals?: boolean;
  previewMode?: boolean;
}

/**
 * 專屬「黑白手帳版 PDF」列印與預覽排版元件
 * - 一般狀態（previewMode = false）：螢幕隱藏（hidden print:block），按 Ctrl+P / Cmd+P 直接印出整冊
 * - 預覽狀態（previewMode = true）：於螢幕呈現 A4 紙感黑白全冊預覽，點擊列印時隱藏頂部工具列並輸出乾淨 PDF
 */
export const PrintHandbook: React.FC<PrintHandbookProps> = ({
  trip,
  journals = [],
  includeJournals = true,
  previewMode = false,
}) => {
  const settlement = useMemo(() => calculateTripSettlement(trip), [trip]);
  const packingList = trip.packingList || [];

  return (
    <div
      id="print-handbook-root"
      className={
        previewMode
          ? 'block w-full max-w-[760px] mx-auto bg-white text-[#1A1A1A] border border-[#E2E2DF] p-6 sm:p-10 my-5 print:my-0 print:p-0 print:border-0 print:max-w-none'
          : 'hidden print:block w-full bg-white text-[#1A1A1A]'
      }
    >
      {/* 一、旅程封面資訊區 */}
      <header className="border-b-2 border-[#1A1A1A] pb-5 mb-6 print-avoid-break">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo-mark.png"
              alt="步旅 StepNote"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <p className="text-[10px] tracking-[0.24em] uppercase text-[#666666] num-tabular">
                STEPNOTE · POCKET TRAVEL HANDBOOK
              </p>
              <h1 className="font-serif-jp text-[26px] font-bold text-[#1A1A1A] leading-snug mt-0.5">
                {trip.title}
              </h1>
            </div>
          </div>

          <div className="text-right text-[12px] text-[#666666] num-tabular shrink-0">
            <div className="font-semibold text-[#1A1A1A]">
              {formatTripDateRange(trip.startDate, trip.daysCount)}
            </div>
            <div className="mt-0.5">
              匯率：1 {trip.currency} = {trip.exchangeRate} {trip.baseCurrency}
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E2E2DF] flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div>
            <span className="text-[#666666]">同行旅伴（{trip.members.length} 人）：</span>
            <strong className="text-[#1A1A1A] font-medium">
              {trip.members.join('、')}
            </strong>
          </div>
          <div className="text-[#666666] num-tabular">
            消費幣別：{trip.currency} ／ 結算主幣別：{trip.baseCurrency}
          </div>
        </div>

        {/* 行前打包清單精簡雙欄核對區 */}
        {packingList.length > 0 && (
          <div className="mt-4 p-3 border border-[#E2E2DF] bg-[#FAF9F6] print-avoid-break">
            <div className="text-[11px] font-semibold tracking-wider text-[#1A1A1A] mb-2">
              行前打包核對清單
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[12px]">
              {packingList.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <span className="inline-block w-3.5 h-3.5 border border-[#1A1A1A] text-center leading-[12px] text-[10px] shrink-0">
                    {item.done ? '✓' : ''}
                  </span>
                  <span className={item.done ? 'line-through text-[#666666]' : 'text-[#1A1A1A]'}>
                    {item.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* 二、每日步履（今日便條 ＋ 必去行程時間軸） */}
      <section className="space-y-6">
        {trip.days.map((day) => {
          const mustSteps = day.steps.filter((s) => s.status === 'must');
          const backupSteps = day.steps.filter((s) => s.status === 'backup');
          const hasNote =
            Boolean(day.note.hotelName.trim()) || day.note.reminders.length > 0;

          return (
            <div key={day.dayNumber} className="pb-5 border-b border-[#E2E2DF]">
              {/* 當日標題列 */}
              <div className="flex items-baseline justify-between mb-3 print-avoid-break">
                <div className="flex items-baseline gap-2.5">
                  <span className="px-2.5 py-0.5 bg-[#1A1A1A] text-white text-[12px] font-semibold num-tabular">
                    Day {day.dayNumber}
                  </span>
                  <span className="text-[13px] font-semibold text-[#1A1A1A] num-tabular">
                    {getDayDateLabel(trip.startDate, day.dayNumber)}
                  </span>
                  {day.subtitle && (
                    <h2 className="font-serif-jp text-[17px] font-bold text-[#1A1A1A]">
                      · {day.subtitle}
                    </h2>
                  )}
                </div>
                <span className="text-[11px] text-[#666666] num-tabular">
                  必去 {mustSteps.length} 站
                </span>
              </div>

              {/* 今日便條 */}
              {hasNote && (
                <div className="mb-3.5 p-3 border border-[#E2E2DF] bg-[#FAF9F6] text-[12px] space-y-1.5 print-avoid-break">
                  {day.note.hotelName && (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#1A1A1A]">今晚住宿：</span>
                        <span>{day.note.hotelName}</span>
                      </div>
                      {day.note.checkInOut && (
                        <span className="text-[#666666] num-tabular">
                          {day.note.checkInOut}
                        </span>
                      )}
                    </div>
                  )}

                  {day.note.reminders.length > 0 && (
                    <div className="pt-1 border-t border-dashed border-[#E2E2DF]">
                      <span className="font-semibold text-[#1A1A1A] block mb-1">
                        必備憑證與提醒：
                      </span>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {day.note.reminders.map((rem) => (
                          <li key={rem.id} className="flex items-start gap-1.5">
                            <span className="inline-block mt-0.5 w-3 h-3 border border-[#1A1A1A] text-center leading-[10px] text-[9px] shrink-0">
                              {rem.done ? '✓' : ''}
                            </span>
                            <span
                              className={
                                rem.done ? 'line-through text-[#666666]' : 'text-[#1A1A1A]'
                              }
                            >
                              {rem.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* 必去主行程時間軸 */}
              {mustSteps.length === 0 ? (
                <p className="text-[12px] text-[#666666] italic pl-1">
                  本日尚無排定必去行程（自由散步留白）。
                </p>
              ) : (
                <div className="space-y-2">
                  {mustSteps.map((step, idx) => {
                    const nextStep = idx < mustSteps.length - 1 ? mustSteps[idx + 1] : null;
                    const conflict = nextStep ? getBufferConflict(step, nextStep) : null;
                    const hasTransit =
                      (step.travelAfterMin || 0) > 0 || (step.bufferAfterMin || 0) > 0;
                    const exp = step.expense;
                    const expCur = exp?.currency || trip.currency;

                    return (
                      <React.Fragment key={step.id}>
                        {/* 單張行程卡片（強制防分頁切斷） */}
                        <article className="flex items-stretch gap-3 print-avoid-break">
                          <div className="w-[56px] shrink-0 text-right num-tabular pt-1">
                            <div className="text-[13px] font-bold text-[#1A1A1A]">
                              {step.startTime}
                            </div>
                            <div className="text-[11px] text-[#666666] mt-0.5">
                              {getStepEndTimeDisplay(step)}
                            </div>
                          </div>

                          <div className="flex-1 border border-[#1A1A1A] bg-white p-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white text-[10px] font-medium">
                                  ● 必去
                                </span>
                                <span className="text-[11px] text-[#666666]">
                                  [{STEP_CATEGORY_META[step.category].label}]
                                </span>
                                <h3 className="text-[14px] font-bold text-[#1A1A1A]">
                                  {step.title}
                                </h3>
                              </div>

                              <div className="flex items-center gap-2 text-[11px] num-tabular shrink-0">
                                <span className="text-[#666666]">
                                  停留 {step.durationMin} 分
                                </span>
                                {exp?.actualAmount && exp.actualAmount > 0 ? (
                                  <span className="font-semibold text-[#1A1A1A]">
                                    實付 {formatMoney(exp.actualAmount, expCur)}
                                  </span>
                                ) : exp?.estimatedAmount && exp.estimatedAmount > 0 ? (
                                  <span className="text-[#666666]">
                                    預估 {formatMoney(exp.estimatedAmount, expCur)}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            {step.memo && (
                              <p className="text-[12px] text-[#666666] mt-1.5 leading-relaxed">
                                {step.memo}
                              </p>
                            )}
                          </div>
                        </article>

                        {/* 步間留白連接列 */}
                        {nextStep && (hasTransit || conflict?.hasConflict) && (
                          <div className="flex items-center gap-3 print-avoid-break">
                            <div className="w-[56px] shrink-0 text-right pr-2 text-[#A3A3A3]">
                              ┆
                            </div>
                            <div className="flex-1 px-3 py-1 border border-dashed border-[#A3A3A3] text-[11px] text-[#666666] flex items-center justify-between num-tabular">
                              <span>
                                {hasTransit
                                  ? `${step.travelMode || '移動'} ${step.travelAfterMin} 分${
                                      step.bufferAfterMin > 0
                                        ? ` ＋ 緩衝 ${step.bufferAfterMin} 分`
                                        : ''
                                    }`
                                  : '步間銜接'}
                              </span>
                              {conflict?.hasConflict && (
                                <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white text-[10px]">
                                  ! 時間過緊（差 {conflict.shortfallMin} 分）
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              {/* 雨天／體力備案附註 */}
              {backupSteps.length > 0 && (
                <div className="mt-2.5 pl-[68px] print-avoid-break">
                  <div className="p-2.5 border border-dashed border-[#A3A3A3] text-[11px] text-[#666666]">
                    <span className="font-semibold text-[#1A1A1A]">
                      ○ 當日雨天／體力備案：
                    </span>
                    {backupSteps.map((b) => `${b.title}（${b.durationMin} 分）`).join('、')}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 三、旅費帳頁（總花費與分帳結算表） */}
      <section className="mt-8 pt-4 print-avoid-break">
        <div className="flex items-baseline justify-between border-b-2 border-[#1A1A1A] pb-2 mb-4">
          <h2 className="font-serif-jp text-[20px] font-bold text-[#1A1A1A]">
            旅費總覽與分帳結算表
          </h2>
          <span className="text-[11px] text-[#666666] num-tabular">
            共 {settlement.expenses.length} 筆實際消費
          </span>
        </div>

        {/* 總花費與平均摘要 */}
        <div className="grid grid-cols-3 gap-3 mb-4 text-[12px] num-tabular">
          <div className="p-3 border border-[#E2E2DF] bg-[#FAF9F6]">
            <div className="text-[#666666] text-[11px]">
              整趟總花費（{trip.baseCurrency}）
            </div>
            <div className="text-[18px] font-bold text-[#1A1A1A] mt-0.5">
              {formatMoney(settlement.totalBaseAmount, trip.baseCurrency)}
            </div>
          </div>

          <div className="p-3 border border-[#E2E2DF] bg-[#FAF9F6]">
            <div className="text-[#666666] text-[11px]">
              當地外幣消費小計（{trip.currency}）
            </div>
            <div className="text-[18px] font-bold text-[#1A1A1A] mt-0.5">
              {formatMoney(settlement.totalLocalCurrencyAmount, trip.currency)}
            </div>
          </div>

          <div className="p-3 border border-[#E2E2DF] bg-[#FAF9F6]">
            <div className="text-[#666666] text-[11px]">
              每人平均花費（{trip.members.length} 人）
            </div>
            <div className="text-[18px] font-bold text-[#1A1A1A] mt-0.5">
              {formatMoney(settlement.averagePerMemberBase, trip.baseCurrency)}
            </div>
          </div>
        </div>

        {/* 誰該給誰多少錢：最小轉帳結算清單 */}
        <div className="mb-5 p-3.5 border border-[#1A1A1A] bg-white print-avoid-break">
          <div className="text-[13px] font-semibold text-[#1A1A1A] mb-2">
            最少轉帳結算清單（Net Balance）
          </div>
          {settlement.transfers.length === 0 ? (
            <p className="text-[12px] text-[#666666]">
              {settlement.expenses.length === 0
                ? '尚無實際花費紀錄。'
                : '目前各旅伴帳目完全平衡，無須轉帳。'}
            </p>
          ) : (
            <div className="space-y-1.5 text-[13px] num-tabular">
              {settlement.transfers.map((tr) => (
                <div
                  key={tr.key}
                  className="flex items-center justify-between py-1 border-b border-dashed border-[#E2E2DF] last:border-b-0"
                >
                  <div>
                    <strong className="font-semibold">{tr.from}</strong>
                    <span className="mx-2 text-[#666666]">──→</span>
                    <strong className="font-semibold">{tr.to}</strong>
                    <span className="mx-1.5">：</span>
                    <strong className="font-bold">
                      {formatMoney(tr.amount, trip.baseCurrency)}
                    </strong>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 border border-[#1A1A1A]">
                    {tr.settled ? '✓ 已結清' : '□ 待結清'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 消費明細簡表 */}
        {settlement.expenses.length > 0 && (
          <div>
            <div className="text-[13px] font-semibold text-[#1A1A1A] mb-2">
              實際消費明細表
            </div>
            <table className="w-full border-collapse border border-[#E2E2DF] text-[12px] num-tabular">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#1A1A1A] text-left">
                  <th className="py-1.5 px-2.5 font-semibold">歸屬</th>
                  <th className="py-1.5 px-2.5 font-semibold">項目名稱</th>
                  <th className="py-1.5 px-2.5 font-semibold">代墊／分攤</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">金額</th>
                </tr>
              </thead>
              <tbody>
                {settlement.expenses.map((exp) => (
                  <tr
                    key={`${exp.sourceType}_${exp.id}`}
                    className="border-b border-[#E2E2DF] print-avoid-break"
                  >
                    <td className="py-1.5 px-2.5 text-[#666666] whitespace-nowrap">
                      {exp.dayNumber ? `Day ${exp.dayNumber}` : '共通'}
                    </td>
                    <td className="py-1.5 px-2.5 font-medium text-[#1A1A1A]">
                      {exp.title}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#666666]">
                      {exp.paidBy} 先付 ·{' '}
                      {exp.splitAmong.length === trip.members.length
                        ? '全體均分'
                        : exp.splitAmong.join('、')}
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-semibold text-[#1A1A1A] whitespace-nowrap">
                      {formatMoney(exp.actualAmount, exp.currency)}
                      {exp.currency !== trip.baseCurrency && (
                        <span className="text-[11px] font-normal text-[#666666] ml-1">
                          (≈ {formatMoney(exp.amountInBase, trip.baseCurrency)})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 四、旅途心情手札與拍立得影像紀念（可於頂部開關是否輸出） */}
      {includeJournals && journals.length > 0 && (
        <section id="print-handbook-journals" className="mt-8 pt-4">
          <div className="flex items-baseline justify-between border-b-2 border-[#1A1A1A] pb-2 mb-4 print-avoid-break">
            <h2 className="font-serif-jp text-[20px] font-bold text-[#1A1A1A]">
              旅途心情手札與影像紀念
            </h2>
            <span className="text-[11px] text-[#666666] num-tabular">
              共 {journals.length} 篇手札
            </span>
          </div>

          <div className="space-y-4">
            {journals.map((entry) => {
              const moodMeta = JOURNAL_MOOD_META[entry.mood] || JOURNAL_MOOD_META.chill;
              const isMono = entry.photoFilter === 'mono';

              return (
                <article
                  key={entry.id}
                  className="border border-[#1A1A1A] bg-white p-4 space-y-2.5 print-avoid-break"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E2DF] pb-2">
                    <div className="flex flex-wrap items-baseline gap-2 text-[12px] num-tabular">
                      <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[10.5px] font-semibold">
                        Day {entry.dayNumber}
                      </span>
                      <span className="font-semibold text-[#1A1A1A]">
                        {getDayDateLabel(trip.startDate, entry.dayNumber)} · {entry.time}
                      </span>
                      {entry.locationTitle && (
                        <span className="font-serif-jp text-[13.5px] font-bold text-[#1A1A1A]">
                          {entry.locationTitle}
                        </span>
                      )}
                      {trip.members.length > 1 && (
                        <span className="text-[11px] text-[#666666]">（{entry.author} 記）</span>
                      )}
                    </div>

                    <span className="shrink-0 px-2 py-0.5 border border-[#1A1A1A] bg-[#FAF9F6] font-serif-jp text-[10.5px] font-semibold text-[#1A1A1A]">
                      {moodMeta.stamp}
                    </span>
                  </div>

                  {entry.photos.length > 0 && (
                    <div
                      className={`grid gap-2.5 ${
                        entry.photos.length === 1
                          ? 'grid-cols-1 max-w-[360px]'
                          : entry.photos.length === 2
                            ? 'grid-cols-2'
                            : 'grid-cols-3'
                      }`}
                    >
                      {entry.photos.map((src, idx) => (
                        <div
                          key={idx}
                          className="p-1.5 pb-2.5 bg-[#FAF9F6] border border-[#E2E2DF]"
                        >
                          <div
                            className={`w-full overflow-hidden bg-white ${
                              entry.photos.length === 1 ? 'aspect-[4/3]' : 'aspect-square'
                            }`}
                          >
                            <img
                              src={src}
                              alt={entry.locationTitle || '手札照片'}
                              className={`w-full h-full object-cover ${
                                isMono ? 'grayscale contrast-110' : ''
                              }`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {entry.content && (
                    <p className="text-[13px] text-[#1A1A1A] leading-[1.85] whitespace-pre-wrap font-serif-jp">
                      {entry.content}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
