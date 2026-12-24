import { ArrowRight, Check, Plus, RotateCcw, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { PackingItem, Trip } from '../types/stepnote';
import { createDefaultPackingList } from '../utils/storage';
import { generateId, getDayDateLabel } from '../utils/time';

interface ChecklistViewProps {
  trip: Trip;
  onToggleDayReminder: (dayNumber: number, reminderId: string) => void;
  onJumpToDay: (dayNumber: number) => void;
  onUpdatePackingList: (nextList: PackingItem[]) => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  trip,
  onToggleDayReminder,
  onJumpToDay,
  onUpdatePackingList,
}) => {
  const [showCompletedReminders, setShowCompletedReminders] = useState(false);
  const [newItemText, setNewItemText] = useState('');

  const packingList = trip.packingList || [];
  const donePackingCount = packingList.filter((p) => p.done).length;

  // 彙整各天「今日便條」內的提醒事項
  const dayReminderGroups = useMemo(() => {
    return trip.days
      .map((day) => {
        const items = showCompletedReminders
          ? day.note.reminders
          : day.note.reminders.filter((r) => !r.done);
        return {
          dayNumber: day.dayNumber,
          subtitle: day.subtitle,
          dateLabel: getDayDateLabel(trip.startDate, day.dayNumber),
          items,
          totalInDay: day.note.reminders.length,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [trip.days, trip.startDate, showCompletedReminders]);

  const totalPendingReminders = useMemo(
    () =>
      trip.days.reduce(
        (sum, d) => sum + d.note.reminders.filter((r) => !r.done).length,
        0
      ),
    [trip.days]
  );

  const totalAllReminders = useMemo(
    () => trip.days.reduce((sum, d) => sum + d.note.reminders.length, 0),
    [trip.days]
  );

  const handleAddPackingItem = () => {
    const text = newItemText.trim();
    if (!text) return;
    onUpdatePackingList([
      ...packingList,
      { id: generateId('pack'), text, done: false },
    ]);
    setNewItemText('');
  };

  const handleTogglePackingItem = (itemId: string) => {
    onUpdatePackingList(
      packingList.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      )
    );
  };

  const handleDeletePackingItem = (itemId: string) => {
    onUpdatePackingList(packingList.filter((item) => item.id !== itemId));
  };

  const handleResetPackingChecks = () => {
    onUpdatePackingList(packingList.map((item) => ({ ...item, done: false })));
  };

  const handleRestoreDefaults = () => {
    onUpdatePackingList(createDefaultPackingList());
  };

  return (
    <div className="flex-1 flex flex-col px-4 pt-4 pb-16 space-y-5">
      {/* 1. 必備預約與待辦彙整區（跨天自動雙向連動） */}
      <section className="bg-white border border-[#E2E2DF] p-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2E2DF]">
          <div>
            <h2 className="font-serif-jp text-[16px] font-semibold text-[#1A1A1A]">
              必備預約與憑證彙整
            </h2>
            <p className="text-[12px] text-[#666666] mt-0.5 num-tabular">
              自動連動各日「今日便條」· 待完成 {totalPendingReminders} 項
            </p>
          </div>

          {totalAllReminders > 0 && (
            <button
              type="button"
              id="btn-toggle-completed-reminders"
              onClick={() => setShowCompletedReminders((s) => !s)}
              className="shrink-0 px-2.5 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] bg-[#FAF9F6] text-[11px] text-[#1A1A1A] cursor-pointer"
            >
              {showCompletedReminders ? '僅看未打勾' : '顯示已打勾'}
            </button>
          )}
        </div>

        <div className="mt-3.5">
          {dayReminderGroups.length === 0 ? (
            <div className="py-6 px-4 bg-[#FAF9F6] border border-dashed border-[#A3A3A3] text-center">
              <p className="text-[13px] font-medium text-[#1A1A1A]">
                {totalAllReminders === 0
                  ? '目前各日「今日便條」尚無新增提醒事項'
                  : '✓ 各日必備憑證與提醒皆已準備完成'}
              </p>
              <p className="text-[12px] text-[#666666] mt-1">
                在「步履」各天的今日便條新增提醒（如 QR Code、取票憑證），未打勾項目會自動彙整於此。
              </p>
            </div>
          ) : (
            <div id="pending-reminders-summary" className="space-y-3.5">
              {dayReminderGroups.map((group) => (
                <div key={group.dayNumber}>
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="font-semibold text-[#1A1A1A] num-tabular">
                      Day {group.dayNumber}（{group.dateLabel}）
                      {group.subtitle ? ` · ${group.subtitle}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToDay(group.dayNumber)}
                      className="inline-flex items-center gap-0.5 text-[11px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                    >
                      查看當日
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <ul className="space-y-1.5">
                    {group.items.map((rem) => (
                      <li
                        key={rem.id}
                        className="py-2 px-3 bg-[#FAF9F6] border border-[#E2E2DF] flex items-start gap-2.5"
                      >
                        <button
                          type="button"
                          id={`checklist-rem-${rem.id}`}
                          onClick={() => onToggleDayReminder(group.dayNumber, rem.id)}
                          className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 shrink-0 border flex items-center justify-center ${
                              rem.done
                                ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                                : 'bg-white border-[#1A1A1A]'
                            }`}
                          >
                            {rem.done && <Check className="w-3 h-3" strokeWidth={2.2} />}
                          </span>
                          <span
                            className={`text-[13px] leading-snug break-words ${
                              rem.done ? 'line-through text-[#A3A3A3]' : 'text-[#1A1A1A]'
                            }`}
                          >
                            {rem.text}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. 行前打包清單 */}
      <section className="bg-white border border-[#E2E2DF] p-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2E2DF]">
          <div>
            <h2 className="font-serif-jp text-[16px] font-semibold text-[#1A1A1A]">
              行前打包清單
            </h2>
            <p className="text-[12px] text-[#666666] mt-0.5 num-tabular">
              已打包 {donePackingCount} / {packingList.length} 項
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {packingList.length === 0 ? (
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="px-2.5 py-1 border border-[#1A1A1A] bg-white text-[11px] text-[#1A1A1A] font-medium hover:bg-[#FAF9F6] cursor-pointer"
              >
                載入預設範本
              </button>
            ) : (
              donePackingCount > 0 && (
                <button
                  type="button"
                  id="btn-reset-packing-checks"
                  onClick={handleResetPackingChecks}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] bg-[#FAF9F6] text-[11px] text-[#1A1A1A] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.6} />
                  重置勾選
                </button>
              )
            )}
          </div>
        </div>

        {/* 打包項目列表 */}
        <ul id="packing-list-items" className="mt-3.5 space-y-1.5">
          {packingList.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-2 py-2 px-3 bg-[#FAF9F6] border border-[#E2E2DF]"
            >
              <button
                type="button"
                onClick={() => handleTogglePackingItem(item.id)}
                className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
              >
                <span
                  className={`mt-0.5 w-4 h-4 shrink-0 border flex items-center justify-center ${
                    item.done
                      ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                      : 'bg-white border-[#1A1A1A]'
                  }`}
                >
                  {item.done && <Check className="w-3 h-3" strokeWidth={2.2} />}
                </span>
                <span
                  className={`text-[13.5px] leading-snug break-words ${
                    item.done ? 'line-through text-[#A3A3A3]' : 'text-[#1A1A1A]'
                  }`}
                >
                  {item.text}
                </span>
              </button>

              <button
                type="button"
                aria-label={`刪除打包項目 ${item.text}`}
                onClick={() => handleDeletePackingItem(item.id)}
                className="p-0.5 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>

        {/* 新增自訂打包項目 ＋ 常用快選（減少手機打字） */}
        <div className="mt-3.5 space-y-2">
          <div className="flex items-center gap-2">
            <input
              id="input-new-packing"
              type="text"
              enterKeyHint="done"
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPackingItem();
                }
              }}
              placeholder="新增隨身物品（如：相機記憶卡）"
              className="flex-1 px-3 py-2.5 bg-white border border-dashed border-[#A3A3A3] focus:border-solid focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
            />
            <button
              type="button"
              id="btn-add-packing"
              onClick={handleAddPackingItem}
              className="px-3.5 py-2.5 bg-[#1A1A1A] text-white text-[13px] font-medium inline-flex items-center gap-1 hover:bg-[#333333] cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
              新增
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#666666]">點選快加：</span>
            {['摺疊傘／雨具', '萬國轉接頭', '環保購物袋', '太陽眼鏡', '退稅密封袋']
              .filter((preset) => !packingList.some((p) => p.text === preset))
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdatePackingList([
                      ...packingList,
                      { id: generateId('pack'), text: preset, done: false },
                    ])
                  }
                  className="px-2 py-0.5 bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                >
                  ＋ {preset}
                </button>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
};
