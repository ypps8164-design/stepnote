import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  CopyCheck,
  Pencil,
  Plus,
  Umbrella,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { STEP_CATEGORY_META, type Day, type Step, type StepStatus, type Trip } from '../types/stepnote';
import {
  buildDailyGoogleMapsDirUrl,
  canRemoteResolveGoogleMapsUrl,
  parseGoogleMapsUrlInput,
  resolveRemoteGoogleMapsUrl,
} from '../utils/maps';
import { useMobileViewport } from '../utils/mobileViewport';
import { calculateDayBudgetSummary, formatMoney } from '../utils/settlement';
import {
  generateId,
  getDayDateLabel,
  getDefaultNextStartTime,
  getTripTodayDayNumber,
  insertBackupIntoTimeline,
  moveMustStepWithCascade,
  resolveGoogleMapsUrl,
  sortStepsChronologically,
  swapBackupWithMust,
  type HotelInfoPayload,
} from '../utils/time';
import { ApplyHotelModal } from './ApplyHotelModal';
import { BufferBlock } from './BufferBlock';
import { MoveStepDayModal } from './MoveStepDayModal';
import { CategoryIcon, StepCard } from './StepCard';
import { StepFormModal } from './StepFormModal';
import { SwapBackupModal } from './SwapBackupModal';

interface ItineraryViewProps {
  trip: Trip;
  selectedDayNumber: number;
  onSelectDay: (dayNumber: number) => void;
  onUpdateDay: (dayNumber: number, updater: (day: Day) => Day) => void;
  onMoveStepToDay: (fromDayNumber: number, toDayNumber: number, step: Step) => void;
  onApplyHotelToDays: (
    targetDayNumbers: number[],
    hotel: HotelInfoPayload,
    toastMessage?: string
  ) => void;
  onWriteJournalFromStep?: (dayNumber: number, step: Step) => void;
  onNotify?: (message: string) => void;
}

export const ItineraryView: React.FC<ItineraryViewProps> = ({
  trip,
  selectedDayNumber,
  onSelectDay,
  onUpdateDay,
  onMoveStepToDay,
  onApplyHotelToDays,
  onWriteJournalFromStep,
  onNotify,
}) => {
  const { mobileTyping } = useMobileViewport();
  const dayTabsContainerRef = useRef<HTMLDivElement | null>(null);

  const currentDay =
    trip.days.find((d) => d.dayNumber === selectedDayNumber) || trip.days[0];
  const todayDayNumber = getTripTodayDayNumber(trip.startDate, trip.daysCount);
  const currentDayNum = currentDay?.dayNumber ?? 1;

  // 切換天數或打開手帳自動定位至今日天數時，將橫向天數列平滑捲動至該分頁可見位置
  useEffect(() => {
    const container = dayTabsContainerRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLElement>(
      `[data-day-tab="${currentDayNum}"]`
    );
    if (!activeBtn) return;
    const targetLeft =
      activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.offsetWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
  }, [trip.id, currentDayNum]);

  const [editingSubtitle, setEditingSubtitle] = useState(false);
  const [subtitleDraft, setSubtitleDraft] = useState('');

  const [noteOpen, setNoteOpen] = useState(false);
  const [editingHotel, setEditingHotel] = useState(false);
  const [hotelNameDraft, setHotelNameDraft] = useState('');
  const [checkInOutDraft, setCheckInOutDraft] = useState('');
  const [hotelMapDraft, setHotelMapDraft] = useState('');
  const [hotelAlsoApplyDays, setHotelAlsoApplyDays] = useState<number[]>([]);
  const [applyHotelModalOpen, setApplyHotelModalOpen] = useState(false);
  const [newReminderText, setNewReminderText] = useState('');

  const [backupOpen, setBackupOpen] = useState(true);

  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<Step | null>(null);
  const [defaultModalStatus, setDefaultModalStatus] = useState<StepStatus>('must');

  const [swapTargetBackup, setSwapTargetBackup] = useState<Step | null>(null);
  const [moveDayTargetStep, setMoveDayTargetStep] = useState<Step | null>(null);

  if (!currentDay) return null;

  const mustSteps = currentDay.steps.filter((s) => s.status === 'must');
  const backupSteps = currentDay.steps.filter((s) => s.status === 'backup');
  const dayBudget = calculateDayBudgetSummary(currentDay, trip);

  const doneRemindersCount = currentDay.note.reminders.filter((r) => r.done).length;
  const totalRemindersCount = currentDay.note.reminders.length;

  // 編輯當日小標題
  const startEditSubtitle = () => {
    setSubtitleDraft(currentDay.subtitle);
    setEditingSubtitle(true);
  };

  const commitSubtitle = () => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      subtitle: subtitleDraft.trim(),
    }));
    setEditingSubtitle(false);
  };

  // 編輯住宿資訊
  const startEditHotel = () => {
    setHotelNameDraft(currentDay.note.hotelName);
    setCheckInOutDraft(currentDay.note.checkInOut);
    setHotelMapDraft(currentDay.note.hotelMapUrl);
    setHotelAlsoApplyDays([]);
    setEditingHotel(true);
  };

  const toggleHotelAlsoApplyDay = (dayNum: number) => {
    setHotelAlsoApplyDays((prev) =>
      prev.includes(dayNum)
        ? prev.filter((n) => n !== dayNum)
        : [...prev, dayNum].sort((a, b) => a - b)
    );
  };

  const saveHotelInfo = () => {
    const payload: HotelInfoPayload = {
      hotelName: hotelNameDraft.trim(),
      checkInOut: checkInOutDraft.trim(),
      hotelMapUrl: hotelMapDraft.trim(),
    };
    const extraDays = hotelAlsoApplyDays.filter((n) => n !== currentDay.dayNumber);
    const allTargets = [currentDay.dayNumber, ...extraDays];
    const toastMessage =
      extraDays.length > 0 && payload.hotelName
        ? `已儲存並將「${payload.hotelName}」套用至 ${extraDays.map((n) => `Day ${n}`).join('、')}`
        : undefined;

    onApplyHotelToDays(allTargets, payload, toastMessage);
    setHotelAlsoApplyDays([]);
    setEditingHotel(false);
  };

  // 新增提醒
  const handleAddReminder = () => {
    const text = newReminderText.trim();
    if (!text) return;
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      note: {
        ...d.note,
        reminders: [
          ...d.note.reminders,
          { id: generateId('rem'), text, done: false },
        ],
      },
    }));
    setNewReminderText('');
  };

  const handleToggleReminder = (remId: string) => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      note: {
        ...d.note,
        reminders: d.note.reminders.map((r) =>
          r.id === remId ? { ...r, done: !r.done } : r
        ),
      },
    }));
  };

  const handleDeleteReminder = (remId: string) => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      note: {
        ...d.note,
        reminders: d.note.reminders.filter((r) => r.id !== remId),
      },
    }));
  };

  // 儲存新增或編輯的 Step（必去行程自動依開始時間先後排定）
  const handleSaveStep = (saved: Step) => {
    onUpdateDay(currentDay.dayNumber, (d) => {
      const exists = d.steps.some((s) => s.id === saved.id);
      const nextSteps = exists
        ? d.steps.map((s) => (s.id === saved.id ? saved : s))
        : [...d.steps, saved];
      return {
        ...d,
        steps: sortStepsChronologically(nextSteps),
      };
    });
  };

  const handleDeleteStep = (stepId: string) => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      steps: d.steps.filter((s) => s.id !== stepId),
    }));
  };

  const handleMoveMustStep = (stepId: string, direction: 'up' | 'down') => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      steps: moveMustStepWithCascade(d.steps, stepId, direction),
    }));
  };

  const handleSaveBuffer = (
    prevStepId: string,
    updates: { travelMode: string; travelAfterMin: number; bufferAfterMin: number }
  ) => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      steps: d.steps.map((s) =>
        s.id === prevStepId
          ? {
              ...s,
              travelMode: updates.travelMode,
              travelAfterMin: updates.travelAfterMin,
              bufferAfterMin: updates.bufferAfterMin,
            }
          : s
      ),
    }));
  };

  const handleAutoShiftNextStep = (nextStepId: string, newStartTime: string) => {
    onUpdateDay(currentDay.dayNumber, (d) => ({
      ...d,
      steps: sortStepsChronologically(
        d.steps.map((s) =>
          s.id === nextStepId ? { ...s, startTime: newStartTime } : s
        )
      ),
    }));
  };

  return (
    <div className="flex-1 flex flex-col pb-28">
      {/* 天數橫向分頁列 */}
      <section className="bg-[#FAF9F6] border-b border-[#E2E2DF] px-4 pt-3 pb-3.5">
        <div
          ref={dayTabsContainerRef}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {trip.days.map((day) => {
            const active = day.dayNumber === currentDay.dayNumber;
            const isToday = todayDayNumber === day.dayNumber;
            return (
              <button
                key={day.dayNumber}
                type="button"
                id={`tab-day-${day.dayNumber}`}
                data-day-tab={day.dayNumber}
                onClick={() => {
                  setEditingSubtitle(false);
                  setEditingHotel(false);
                  setHotelAlsoApplyDays([]);
                  onSelectDay(day.dayNumber);
                }}
                className={`shrink-0 px-3.5 py-1.5 border text-left transition-colors cursor-pointer num-tabular ${
                  active
                    ? 'bg-white border-[#1A1A1A] text-[#1A1A1A]'
                    : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight">
                  <span>Day {day.dayNumber}</span>
                  {isToday && (
                    <span
                      id={`badge-today-day-${day.dayNumber}`}
                      className={`px-1 py-px text-[10px] font-medium leading-tight border ${
                        active
                          ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                          : 'bg-white text-[#1A1A1A] border-[#1A1A1A]'
                      }`}
                    >
                      今日
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#666666] mt-0.5">
                  {getDayDateLabel(trip.startDate, day.dayNumber)}
                </div>
              </button>
            );
          })}
        </div>

        {/* 當日小標題（可點擊原地編輯） */}
        <div className="mt-3 flex items-center justify-between gap-2">
          {!editingSubtitle ? (
            <button
              type="button"
              id="btn-edit-day-subtitle"
              onClick={startEditSubtitle}
              className="group flex items-center gap-1.5 text-left cursor-pointer max-w-full"
            >
              <h2 className="font-serif-jp text-[18px] font-semibold text-[#1A1A1A] truncate">
                {currentDay.subtitle || (
                  <span className="text-[#A3A3A3] font-normal text-[15px]">
                    點擊設定 Day {currentDay.dayNumber} 當日小標題...
                  </span>
                )}
              </h2>
              <Pencil
                className="w-3.5 h-3.5 text-[#A3A3A3] group-hover:text-[#1A1A1A] shrink-0"
                strokeWidth={1.5}
              />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 w-full">
              <input
                type="text"
                enterKeyHint="done"
                aria-label="編輯當日小標題"
                value={subtitleDraft}
                onChange={(e) => setSubtitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitSubtitle();
                  if (e.key === 'Escape') setEditingSubtitle(false);
                }}
                placeholder="例如：淺草與晴空塔散步"
                autoFocus
                className="flex-1 px-3 py-2 bg-white border border-[#1A1A1A] outline-none text-[16px] text-[#1A1A1A] font-serif-jp"
              />
              <button
                type="button"
                onClick={commitSubtitle}
                className="px-3.5 py-2 bg-[#1A1A1A] text-white text-[13px] font-medium cursor-pointer shrink-0"
              >
                儲存
              </button>
              <button
                type="button"
                onClick={() => setEditingSubtitle(false)}
                className="px-2.5 py-2 bg-white border border-[#E2E2DF] text-[#666666] text-[13px] cursor-pointer shrink-0"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 「今日便條」置頂夾頁 */}
      <section className="px-4 pt-3.5">
        <div className="bg-white border border-[#E2E2DF]">
          <button
            type="button"
            id="btn-toggle-day-note"
            onClick={() => setNoteOpen((o) => !o)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#FAF9F6]/60 transition-colors"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-[12px] font-semibold text-[#1A1A1A] shrink-0 border-r border-[#E2E2DF] pr-2">
                今日便條
              </span>
              <span className="text-[12px] text-[#666666] truncate num-tabular">
                {currentDay.note.hotelName
                  ? `宿：${currentDay.note.hotelName}`
                  : '尚未填寫住宿'}
                {totalRemindersCount > 0
                  ? ` · 提醒 ${doneRemindersCount}/${totalRemindersCount}`
                  : ''}
              </span>
            </div>
            {noteOpen ? (
              <ChevronUp className="w-4 h-4 text-[#666666] shrink-0" strokeWidth={1.6} />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#666666] shrink-0" strokeWidth={1.6} />
            )}
          </button>

          {noteOpen && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E2E2DF] space-y-3.5 animate-fade-in">
              {/* 今晚住宿 */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium tracking-wider text-[#666666]">
                    今晚住宿
                  </span>
                  {!editingHotel && (
                    <button
                      type="button"
                      onClick={startEditHotel}
                      className="text-[11px] text-[#1A1A1A] underline cursor-pointer"
                    >
                      {currentDay.note.hotelName ? '編輯住宿' : '＋ 填寫住宿'}
                    </button>
                  )}
                </div>

                {!editingHotel ? (
                  currentDay.note.hotelName ? (
                    <div className="p-2.5 bg-[#FAF9F6] border border-[#E2E2DF] flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#1A1A1A] break-words">
                          {currentDay.note.hotelName}
                        </p>
                        {currentDay.note.checkInOut && (
                          <p className="text-[12px] text-[#666666] mt-0.5 num-tabular">
                            {currentDay.note.checkInOut}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5">
                        {trip.days.length > 1 && (
                          <button
                            type="button"
                            id="btn-open-apply-hotel"
                            onClick={() => setApplyHotelModalOpen(true)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A] cursor-pointer"
                          >
                            <CopyCheck className="w-3 h-3" strokeWidth={1.7} />
                            套用其他天
                          </button>
                        )}
                        <a
                          href={resolveGoogleMapsUrl(
                            currentDay.note.hotelName,
                            currentDay.note.hotelMapUrl
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 px-2 py-1 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11px] text-[#1A1A1A]"
                        >
                          地圖
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#A3A3A3]">
                      尚未記錄今晚入住飯店與入住／退房時間。
                    </p>
                  )
                ) : (
                  <div className="p-3 bg-[#FAF9F6] border border-[#1A1A1A] space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-[#666666] mb-1">
                        飯店名稱
                      </label>
                      <input
                        id="input-hotel-name"
                        type="text"
                        enterKeyHint="done"
                        value={hotelNameDraft}
                        onChange={(e) => setHotelNameDraft(e.target.value)}
                        placeholder="飯店或民宿名稱"
                        className="w-full px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-[11px] text-[#666666]">
                          入住／退房時間
                        </label>
                        <div className="flex gap-1">
                          {['15:00 入住 / 11:00 退房', '15:00 入住 / 10:00 退房'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setCheckInOutDraft(preset)}
                              className="px-1.5 py-0.5 bg-white border border-[#E2E2DF] text-[10px] text-[#666666] hover:border-[#1A1A1A] num-tabular cursor-pointer"
                            >
                              {preset.replace(' 入住 / ', '–').replace(' 退房', '')}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        enterKeyHint="done"
                        value={checkInOutDraft}
                        onChange={(e) => setCheckInOutDraft(e.target.value)}
                        placeholder="例如：15:00 入住 / 11:00 退房"
                        className="w-full px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#666666] mb-1">
                        Google Maps 連結或地址（貼上地圖連結或短網址可自動帶入飯店名）
                      </label>
                      <input
                        type="text"
                        enterKeyHint="done"
                        value={hotelMapDraft}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHotelMapDraft(val);
                          if (!hotelNameDraft.trim()) {
                            const parsed = parseGoogleMapsUrlInput(val);
                            if (parsed.kind === 'parsed') {
                              setHotelNameDraft(parsed.title);
                              setHotelMapDraft(parsed.mapUrl);
                            } else if (
                              parsed.kind === 'short' ||
                              (parsed.kind === 'url_only' &&
                                canRemoteResolveGoogleMapsUrl(parsed.mapUrl))
                            ) {
                              setHotelMapDraft(parsed.mapUrl);
                              void resolveRemoteGoogleMapsUrl(parsed.mapUrl).then((res) => {
                                if (res.title) {
                                  setHotelNameDraft((curr) => (curr.trim() ? curr : res.title!));
                                }
                                if (res.resolvedUrl) {
                                  setHotelMapDraft((curr) =>
                                    curr === parsed.mapUrl ? res.resolvedUrl : curr
                                  );
                                }
                              });
                            }
                          }
                        }}
                        placeholder="貼上飯店 Google Maps 網址或地址（選填）"
                        className="w-full px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                      />
                    </div>

                    {trip.days.length > 1 && (
                      <div className="pt-2 border-t border-[#E2E2DF] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#666666]">
                            一併套用此住宿至其他天（選填）
                          </span>
                          <div className="flex items-center gap-2">
                            {trip.days.some(
                              (d) =>
                                d.dayNumber > currentDay.dayNumber &&
                                d.dayNumber < trip.days.length
                            ) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setHotelAlsoApplyDays(
                                    trip.days
                                      .filter(
                                        (d) =>
                                          d.dayNumber > currentDay.dayNumber &&
                                          d.dayNumber < trip.days.length
                                      )
                                      .map((d) => d.dayNumber)
                                  )
                                }
                                className="text-[11px] text-[#1A1A1A] underline cursor-pointer"
                              >
                                連住至前一晚
                              </button>
                            )}
                            {hotelAlsoApplyDays.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setHotelAlsoApplyDays([])}
                                className="text-[11px] text-[#666666] underline cursor-pointer"
                              >
                                清除
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setHotelAlsoApplyDays(
                                    trip.days
                                      .filter((d) => d.dayNumber !== currentDay.dayNumber)
                                      .map((d) => d.dayNumber)
                                  )
                                }
                                className="text-[11px] text-[#666666] hover:text-[#1A1A1A] underline cursor-pointer"
                              >
                                全選
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {trip.days
                            .filter((d) => d.dayNumber !== currentDay.dayNumber)
                            .map((d) => {
                              const checked = hotelAlsoApplyDays.includes(d.dayNumber);
                              return (
                                <button
                                  key={d.dayNumber}
                                  type="button"
                                  id={`chip-inline-hotel-day-${d.dayNumber}`}
                                  onClick={() => toggleHotelAlsoApplyDay(d.dayNumber)}
                                  className={`px-2.5 py-1 text-[11.5px] border num-tabular cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                                      : 'bg-white border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A]'
                                  }`}
                                >
                                  {checked ? '✓ ' : ''}Day {d.dayNumber}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setHotelAlsoApplyDays([]);
                          setEditingHotel(false);
                        }}
                        className="px-3 py-1.5 border border-[#E2E2DF] bg-white text-[13px] text-[#666666] cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        id="btn-save-hotel-info"
                        onClick={saveHotelInfo}
                        className="px-3.5 py-1.5 bg-[#1A1A1A] text-white text-[13px] font-medium cursor-pointer num-tabular"
                      >
                        {hotelAlsoApplyDays.length > 0
                          ? `儲存並套用（共 ${hotelAlsoApplyDays.length + 1} 天）`
                          : '儲存住宿'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 今日必備憑證與提醒 */}
              <div className="pt-2.5 border-t border-[#E2E2DF]">
                <span className="block text-[11px] font-medium tracking-wider text-[#666666] mb-2">
                  今日必備憑證與提醒
                </span>

                <ul className="space-y-1.5 mb-2.5">
                  {currentDay.note.reminders.map((rem) => (
                    <li
                      key={rem.id}
                      className="flex items-start justify-between gap-2 py-1.5 px-2.5 bg-[#FAF9F6] border border-[#E2E2DF]"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleReminder(rem.id)}
                        className="flex items-start gap-2 text-left flex-1 cursor-pointer"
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

                      <button
                        type="button"
                        aria-label={`刪除提醒 ${rem.text}`}
                        onClick={() => handleDeleteReminder(rem.id)}
                        className="p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-1.5">
                  <input
                    id="input-new-reminder"
                    type="text"
                    enterKeyHint="done"
                    value={newReminderText}
                    onChange={(e) => setNewReminderText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddReminder();
                      }
                    }}
                    placeholder="新增提醒（如：14:00 新幹線 QR Code）"
                    className="flex-1 px-3 py-2 bg-white border border-dashed border-[#A3A3A3] focus:border-solid focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddReminder}
                    className="px-3 py-2 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium hover:bg-[#FAF9F6] cursor-pointer shrink-0"
                  >
                    ＋ 新增
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 時間軸主體（必去主行程 ＋ 步間留白） */}
      <section className="px-4 pt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-[13px] font-bold tracking-wide text-[#1A1A1A] num-tabular">
            ● 每日必去行程（{mustSteps.length} 站）
          </h3>

          <button
            type="button"
            id="btn-daily-route-map"
            onClick={() => {
              const result = buildDailyGoogleMapsDirUrl(currentDay.steps);
              if (!result.ok) {
                onNotify?.('至少需要 2 個必去地點才能規劃路線');
                return;
              }
              window.open(result.url, '_blank', 'noopener,noreferrer');
            }}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[11px] font-medium hover:bg-[#FAF9F6] transition-colors cursor-pointer"
          >
            在 Google 地圖看本日路線
            <ArrowUpRight className="w-3 h-3" strokeWidth={1.7} />
          </button>
        </div>

        {mustSteps.length === 0 ? (
          <div className="rounded-xl border border-[#E2E2DF] bg-white py-9 px-5 text-center space-y-3">
            <div>
              <p className="font-serif-jp text-[15px] font-semibold text-[#1A1A1A] mb-1">
                Day {currentDay.dayNumber} 尚無排定必去行程
              </p>
              <p className="text-[12.5px] text-[#666666]">
                先排入今天確定想去的景點或餐廳，雨天替代方案可放進下方備案口袋。
              </p>
            </div>
            <button
              type="button"
              id="btn-inline-add-must"
              onClick={() => {
                setEditingStep(null);
                setDefaultModalStatus('must');
                setStepModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1A1A1A] text-white text-[13px] font-semibold hover:bg-[#333333] cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              新增必去行程
            </button>
          </div>
        ) : (
          <div>
            {mustSteps.map((step, idx) => (
              <React.Fragment key={step.id}>
                <StepCard
                  step={step}
                  tripCurrency={trip.currency}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < mustSteps.length - 1}
                  onMoveUp={() => handleMoveMustStep(step.id, 'up')}
                  onMoveDown={() => handleMoveMustStep(step.id, 'down')}
                  onMoveDay={trip.days.length > 1 ? () => setMoveDayTargetStep(step) : undefined}
                  onWriteJournal={
                    onWriteJournalFromStep
                      ? () => onWriteJournalFromStep(currentDay.dayNumber, step)
                      : undefined
                  }
                  onEdit={() => {
                    setEditingStep(step);
                    setDefaultModalStatus('must');
                    setStepModalOpen(true);
                  }}
                />
                {idx < mustSteps.length - 1 && (
                  <BufferBlock
                    prevStep={step}
                    nextStep={mustSteps[idx + 1]}
                    onSaveBuffer={handleSaveBuffer}
                    onAutoShiftNextStep={handleAutoShiftNextStep}
                  />
                )}
              </React.Fragment>
            ))}

            {/* 時間軸末端直覺接續按鈕：專責新增下一站必去行程 */}
            <div className="flex items-stretch gap-3 mt-2">
              <div className="w-[54px] shrink-0 flex justify-end pr-2">
                <div className="w-px border-l border-dashed border-[#A3A3A3] h-4" />
              </div>
              <button
                type="button"
                id="btn-inline-add-must"
                onClick={() => {
                  setEditingStep(null);
                  setDefaultModalStatus('must');
                  setStepModalOpen(true);
                }}
                className="flex-1 py-2.5 px-3.5 rounded-xl bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                在時間軸接續新增必去行程
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 雨天／體力備案區（完全獨立的視覺區塊與新增按鈕，不與必去行程混用） */}
      <section className="px-4 pt-6 pb-4">
        <div className="rounded-2xl border border-dashed border-[#A3A3A3] bg-white/75 p-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              id="btn-toggle-backup-drawer"
              onClick={() => setBackupOpen((o) => !o)}
              className="flex items-center gap-2 text-left cursor-pointer min-w-0"
            >
              <Umbrella className="w-4 h-4 text-[#1A1A1A] shrink-0" strokeWidth={1.7} />
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-[#1A1A1A]">
                  雨天／體力備案口袋（{backupSteps.length}）
                </div>
                <p className="text-[11.5px] text-[#666666] truncate">
                  不佔時間軸 · 下雨或走累時一鍵替換必去行程
                </p>
              </div>
            </button>

            <button
              type="button"
              aria-label={backupOpen ? '收合備案口袋' : '展開備案口袋'}
              onClick={() => setBackupOpen((o) => !o)}
              className="p-1.5 text-[#666666] hover:text-[#1A1A1A] cursor-pointer shrink-0"
            >
              {backupOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {backupOpen && (
            <div className="mt-3.5 space-y-2.5">
              {backupSteps.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] px-3.5 py-3 text-[12px] text-[#666666] leading-relaxed">
                  尚未放入備案。建議預先收錄 1～2 處室內商場、美術館或咖啡館，免排開始時間，臨時下雨就能隨時替換上場。
                </div>
              ) : (
                backupSteps.map((bStep) => (
                  <article
                    key={bStep.id}
                    id={`backup-card-${bStep.id}`}
                    className="rounded-xl border border-dashed border-[#A3A3A3] bg-[#FAF9F6]/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#666666]">
                        <CategoryIcon category={bStep.category} className="w-3.5 h-3.5" />
                        {STEP_CATEGORY_META[bStep.category].label} · 預估停留{' '}
                        <span className="num-tabular">{bStep.durationMin} 分</span>
                      </span>
                      <span className="px-2 py-0.5 rounded border border-dashed border-[#A3A3A3] bg-white text-[11px] text-[#666666]">
                        ○ 備案
                      </span>
                    </div>

                    <h4 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                      {bStep.title}
                    </h4>
                    {bStep.memo && (
                      <p className="text-[12px] text-[#666666] mt-1 leading-relaxed">
                        {bStep.memo}
                      </p>
                    )}

                    <div className="mt-3 pt-2 border-t border-dashed border-[#E2E2DF] flex items-center justify-between gap-2">
                      <a
                        href={resolveGoogleMapsUrl(bStep.title, bStep.mapUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11.5px] text-[#666666] hover:text-[#1A1A1A]"
                      >
                        導航
                        <ArrowUpRight className="w-3 h-3" />
                      </a>

                      <div className="flex items-center gap-1.5">
                        {trip.days.length > 1 && (
                          <button
                            type="button"
                            id={`btn-move-day-${bStep.id}`}
                            onClick={() => setMoveDayTargetStep(bStep)}
                            className="px-2.5 py-1 rounded border border-[#E2E2DF] hover:border-[#1A1A1A] bg-white text-[11.5px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                          >
                            改天
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStep(bStep);
                            setDefaultModalStatus('backup');
                            setStepModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded border border-[#E2E2DF] hover:border-[#1A1A1A] bg-white text-[11.5px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                        >
                          編輯備案
                        </button>
                        <button
                          type="button"
                          id={`btn-promote-backup-${bStep.id}`}
                          onClick={() => setSwapTargetBackup(bStep)}
                          className="px-2.5 py-1 rounded bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[11.5px] font-semibold hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          替換為主行程
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}

              {/* 獨立醒目的「新增雨天／體力備案」專屬按鈕 */}
              <button
                type="button"
                id="btn-add-backup"
                onClick={() => {
                  setEditingStep(null);
                  setDefaultModalStatus('backup');
                  setStepModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-dashed border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <Umbrella className="w-3.5 h-3.5" strokeWidth={1.8} />
                ＋ 新增雨天／體力備案
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 底部固定列：今日預估/實際花費小計 ＋ 專責「新增必去行程」按鈕（手機打字時自動退讓避免遮住輸入框） */}
      <footer
        className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-[#FAF9F6]/95 backdrop-blur-xs border-t border-[#E2E2DF] px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 ${
          mobileTyping ? 'hidden' : ''
        }`}
      >
        <div className="min-w-0 num-tabular">
          <div className="text-[11px] text-[#666666]">
            今日預估 / 實際花費
          </div>
          <div className="text-[13px] font-semibold text-[#1A1A1A] truncate">
            {formatMoney(dayBudget.estimatedLocal, trip.currency)}
            {' / '}
            {formatMoney(dayBudget.actualLocal, trip.currency)}
          </div>
          {trip.currency !== trip.baseCurrency && (
            <div className="text-[11px] text-[#666666] truncate">
              約 {formatMoney(dayBudget.estimatedBase, trip.baseCurrency)} /{' '}
              {formatMoney(dayBudget.actualBase, trip.baseCurrency)}
            </div>
          )}
        </div>

        <button
          type="button"
          id="btn-add-step"
          onClick={() => {
            setEditingStep(null);
            setDefaultModalStatus('must');
            setStepModalOpen(true);
          }}
          className="shrink-0 h-11 px-4 rounded-xl bg-[#1A1A1A] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          新增必去行程
        </button>
      </footer>

      {/* 必去行程 ／ 雨天備案 各自專屬彈窗 */}
      <StepFormModal
        open={stepModalOpen}
        trip={trip}
        currentDayNumber={currentDay.dayNumber}
        initialStep={editingStep}
        defaultStartTime={getDefaultNextStartTime(currentDay.steps)}
        formMode={defaultModalStatus}
        onClose={() => setStepModalOpen(false)}
        onSave={handleSaveStep}
        onMoveToDay={(targetDayNumber, updatedStep) => {
          onMoveStepToDay(currentDay.dayNumber, targetDayNumber, updatedStep);
          onSelectDay(targetDayNumber);
        }}
        onDelete={handleDeleteStep}
      />

      {/* 將行程轉移至其他天彈窗 */}
      <MoveStepDayModal
        open={Boolean(moveDayTargetStep)}
        trip={trip}
        currentDayNumber={currentDay.dayNumber}
        step={moveDayTargetStep}
        onClose={() => setMoveDayTargetStep(null)}
        onConfirmMove={(targetDayNumber, updatedStep, jumpToTargetDay) => {
          onMoveStepToDay(currentDay.dayNumber, targetDayNumber, updatedStep);
          if (jumpToTargetDay) {
            onSelectDay(targetDayNumber);
          }
        }}
      />

      {/* 將住宿地點套用至其他天彈窗 */}
      <ApplyHotelModal
        open={applyHotelModalOpen}
        trip={trip}
        sourceDayNumber={currentDay.dayNumber}
        hotel={
          currentDay.note.hotelName
            ? {
                hotelName: currentDay.note.hotelName,
                checkInOut: currentDay.note.checkInOut,
                hotelMapUrl: currentDay.note.hotelMapUrl,
              }
            : null
        }
        onClose={() => setApplyHotelModalOpen(false)}
        onConfirmApply={(targetDayNumbers, hotel) => {
          const dayListLabel = targetDayNumbers.map((n) => `Day ${n}`).join('、');
          onApplyHotelToDays(
            targetDayNumbers,
            hotel,
            `已將住宿「${hotel.hotelName}」套用至 ${dayListLabel}`
          );
        }}
      />

      {/* 備案設為主行程（替換或插入）彈窗 */}
      <SwapBackupModal
        open={Boolean(swapTargetBackup)}
        backupStep={swapTargetBackup}
        mustSteps={mustSteps}
        onClose={() => setSwapTargetBackup(null)}
        onSwapWithMust={(backupId, targetMustId) => {
          onUpdateDay(currentDay.dayNumber, (d) => ({
            ...d,
            steps: swapBackupWithMust(d.steps, backupId, targetMustId),
          }));
        }}
        onInsertDirectly={(backupId) => {
          onUpdateDay(currentDay.dayNumber, (d) => ({
            ...d,
            steps: insertBackupIntoTimeline(d.steps, backupId),
          }));
        }}
      />
    </div>
  );
};
