import type { Day, Step } from '../types/stepnote';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/**
 * 將 "HH:mm" 轉換為當日 00:00 起算的分鐘數
 */
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr || !timeStr.includes(':')) return 9 * 60;
  const [hStr, mStr] = timeStr.split(':');
  const h = Number.parseInt(hStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
  return Math.max(0, h * 60 + m);
}

/**
 * 將分鐘數轉換為標準 "HH:mm"（限制於 00:00 ~ 23:59 供 input[type=time] 使用）
 */
export function formatMinutesToInputTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * 格式化顯示用結束時間（若跨午夜則顯示 00:30+1）
 */
export function formatDisplayTimeFromMinutes(totalMin: number): string {
  const normalized = Math.max(0, Math.round(totalMin));
  const dayOffset = Math.floor(normalized / 1440);
  const withinDay = normalized % 1440;
  const h = Math.floor(withinDay / 60);
  const m = withinDay % 60;
  const base = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return dayOffset > 0 ? `${base}+${dayOffset}` : base;
}

export function getStepEndMinutes(step: Pick<Step, 'startTime' | 'durationMin'>): number {
  return parseTimeToMinutes(step.startTime) + Math.max(0, step.durationMin || 0);
}

export function getStepEndTimeDisplay(step: Pick<Step, 'startTime' | 'durationMin'>): string {
  return formatDisplayTimeFromMinutes(getStepEndMinutes(step));
}

export interface BufferConflictResult {
  hasConflict: boolean;
  shortfallMin: number;
  earliestNextMin: number;
  earliestNextTime: string;
}

/**
 * 檢查相鄰兩站主行程的時間衝突：
 * 建議下一站最早開始時間 = 上一站結束時間 + 移動分鐘數 + 緩衝分鐘數
 */
export function getBufferConflict(prevStep: Step, nextStep: Step): BufferConflictResult {
  const prevEnd = getStepEndMinutes(prevStep);
  const travel = Math.max(0, prevStep.travelAfterMin || 0);
  const buffer = Math.max(0, prevStep.bufferAfterMin || 0);
  const earliestNextMin = prevEnd + travel + buffer;
  const nextStartMin = parseTimeToMinutes(nextStep.startTime);
  const shortfallMin = Math.max(0, earliestNextMin - nextStartMin);

  return {
    hasConflict: shortfallMin > 0,
    shortfallMin,
    earliestNextMin,
    earliestNextTime: formatDisplayTimeFromMinutes(earliestNextMin),
  };
}

/**
 * 將當日所有「必去（must）」行程依開始時間由早到晚穩定排序；
 * 相同時間的行程維持既有相對順序，「備案（backup）」保留於陣列後段原順序。
 */
export function sortStepsChronologically(steps: Step[]): Step[] {
  const mustSteps = steps
    .filter((s) => s.status === 'must')
    .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
  const backupSteps = steps.filter((s) => s.status === 'backup');
  return [...mustSteps, ...backupSteps];
}

/**
 * 新增一站預設開始時間：
 * 若當日已有必去行程，自動帶入「最晚結束一站的結束時間 + 30 分鐘」；否則預設 "09:00"
 */
export function getDefaultNextStartTime(steps: Step[]): string {
  const mustSteps = steps.filter((s) => s.status === 'must');
  if (mustSteps.length === 0) return '09:00';
  const latestEndMin = Math.max(...mustSteps.map((s) => getStepEndMinutes(s)));
  const suggestedMin = latestEndMin + 30;
  return formatMinutesToInputTime(Math.min(23 * 60 + 30, suggestedMin));
}

/**
 * 上下調整必去行程順序（穩定互換兩站時段，不重算覆蓋既有排定時間，避免時間亂跳）：
 * 兩張相鄰必去卡片交換位置並互換各自的排定開始時間（以及該時段後的步間留白設定），
 * 確保整日時間點不漂移，且再次反向點擊即可 100% 還原。
 */
export function moveMustStepWithCascade(
  steps: Step[],
  stepId: string,
  direction: 'up' | 'down'
): Step[] {
  const ordered = sortStepsChronologically(steps);
  const mustSteps = ordered.filter((s) => s.status === 'must');
  const backupSteps = ordered.filter((s) => s.status === 'backup');

  const posInMust = mustSteps.findIndex((s) => s.id === stepId);
  if (posInMust === -1) return ordered;

  const targetPosInMust = direction === 'up' ? posInMust - 1 : posInMust + 1;
  if (targetPosInMust < 0 || targetPosInMust >= mustSteps.length) return ordered;

  const firstIdx = Math.min(posInMust, targetPosInMust);
  const secondIdx = Math.max(posInMust, targetPosInMust);

  const originalFirst = mustSteps[firstIdx];
  const originalSecond = mustSteps[secondIdx];

  const nextMust = [...mustSteps];
  nextMust[firstIdx] = {
    ...originalSecond,
    startTime: originalFirst.startTime,
    travelMode: originalFirst.travelMode,
    travelAfterMin: originalFirst.travelAfterMin,
    bufferAfterMin: originalFirst.bufferAfterMin,
  };
  nextMust[secondIdx] = {
    ...originalFirst,
    startTime: originalSecond.startTime,
    travelMode: originalSecond.travelMode,
    travelAfterMin: originalSecond.travelAfterMin,
    bufferAfterMin: originalSecond.bufferAfterMin,
  };

  return [...nextMust, ...backupSteps];
}

/**
 * 將備案卡片替換指定必去行程（一鍵互換狀態與位置，並繼承原必去行程的開始時間與步間交通緩衝）
 */
export function swapBackupWithMust(
  steps: Step[],
  backupId: string,
  targetMustId: string
): Step[] {
  const backupIdx = steps.findIndex((s) => s.id === backupId && s.status === 'backup');
  const mustIdx = steps.findIndex((s) => s.id === targetMustId && s.status === 'must');
  if (backupIdx === -1 || mustIdx === -1) return steps;

  const backupStep = steps[backupIdx];
  const mustStep = steps[mustIdx];

  const promotedStep: Step = {
    ...backupStep,
    status: 'must',
    startTime: mustStep.startTime,
    travelMode: backupStep.travelMode || mustStep.travelMode,
    travelAfterMin: backupStep.travelAfterMin || mustStep.travelAfterMin,
    bufferAfterMin: backupStep.bufferAfterMin || mustStep.bufferAfterMin,
  };

  const demotedStep: Step = {
    ...mustStep,
    status: 'backup',
  };

  const nextSteps = [...steps];
  nextSteps[mustIdx] = promotedStep;
  nextSteps[backupIdx] = demotedStep;
  return sortStepsChronologically(nextSteps);
}

/**
 * 將備案直接插入主時間軸（依開始時間排入必去清單對應位置）
 */
export function insertBackupIntoTimeline(steps: Step[], backupId: string): Step[] {
  const backupStep = steps.find((s) => s.id === backupId && s.status === 'backup');
  if (!backupStep) return steps;

  const remaining = steps.filter((s) => s.id !== backupId);
  const startTime = getDefaultNextStartTime(remaining);
  const promoted: Step = {
    ...backupStep,
    status: 'must',
    startTime,
  };

  return sortStepsChronologically([...remaining, promoted]);
}

/**
 * 將已排定的行程（必去或備案）轉移至其他天，保留地點／時間／備註／花費並依目標天數的時間軸自動排序
 */
export function moveStepToAnotherDay(
  days: Day[],
  fromDayNumber: number,
  toDayNumber: number,
  stepToMove: Step
): Day[] {
  if (fromDayNumber === toDayNumber) return days;
  const hasFrom = days.some((d) => d.dayNumber === fromDayNumber);
  const hasTo = days.some((d) => d.dayNumber === toDayNumber);
  if (!hasFrom || !hasTo) return days;

  // 跨日後清除原本與前一天下一站綁定的步間交通／緩衝，保留其餘完整欄位
  const transferredStep: Step = {
    ...stepToMove,
    travelMode: undefined,
    travelAfterMin: 0,
    bufferAfterMin: 0,
  };

  return days.map((day) => {
    if (day.dayNumber === fromDayNumber) {
      return {
        ...day,
        steps: day.steps.filter((s) => s.id !== stepToMove.id),
      };
    }
    if (day.dayNumber === toDayNumber) {
      const withoutDup = day.steps.filter((s) => s.id !== stepToMove.id);
      return {
        ...day,
        steps: sortStepsChronologically([...withoutDup, transferredStep]),
      };
    }
    return day;
  });
}

export interface HotelInfoPayload {
  hotelName: string;
  checkInOut: string;
  hotelMapUrl: string;
}

/**
 * 將指定住宿資訊批次套用至多個目標天數（完整保留各天原有的行程與提醒清單）
 */
export function applyHotelToDays(
  days: Day[],
  targetDayNumbers: number[],
  hotel: HotelInfoPayload
): Day[] {
  if (targetDayNumbers.length === 0) return days;
  const targetSet = new Set(targetDayNumbers);
  const cleaned: HotelInfoPayload = {
    hotelName: hotel.hotelName.trim(),
    checkInOut: hotel.checkInOut.trim(),
    hotelMapUrl: hotel.hotelMapUrl.trim(),
  };

  return days.map((day) => {
    if (!targetSet.has(day.dayNumber)) return day;
    return {
      ...day,
      note: {
        ...day.note,
        hotelName: cleaned.hotelName,
        checkInOut: cleaned.checkInOut,
        hotelMapUrl: cleaned.hotelMapUrl,
      },
    };
  });
}

/**
 * 建立空白天數資料
 */
export function createEmptyDay(dayNumber: number): Day {
  return {
    dayNumber,
    subtitle: '',
    note: {
      hotelName: '',
      checkInOut: '',
      hotelMapUrl: '',
      reminders: [],
    },
    steps: [],
  };
}

function parseLocalDate(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

/**
 * 格式化旅程日期區間：例如 "2026/05/01 – 05/05 · 5 天"
 */
export function formatTripDateRange(startDate: string, daysCount: number): string {
  const start = parseLocalDate(startDate);
  const count = Math.max(1, daysCount);
  const end = new Date(start);
  end.setDate(start.getDate() + count - 1);

  const sy = start.getFullYear();
  const sm = String(start.getMonth() + 1).padStart(2, '0');
  const sd = String(start.getDate()).padStart(2, '0');

  if (count === 1) {
    return `${sy}/${sm}/${sd} · 1 天`;
  }

  const ey = end.getFullYear();
  const em = String(end.getMonth() + 1).padStart(2, '0');
  const ed = String(end.getDate()).padStart(2, '0');

  const endPart = ey === sy ? `${em}/${ed}` : `${ey}/${em}/${ed}`;
  return `${sy}/${sm}/${sd} – ${endPart} · ${count} 天`;
}

/**
 * 取得單日對應日期與星期：例如 "05/01 (五)"
 */
export function getDayDateLabel(startDate: string, dayNumber: number): string {
  const date = parseLocalDate(startDate);
  date.setDate(date.getDate() + (dayNumber - 1));
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const w = WEEKDAYS_ZH[date.getDay()];
  return `${m}/${d} (${w})`;
}

/**
 * 判斷手機／裝置當地「今天日期」是否落在旅程日期區間內：
 * - 若落在 Day 1 ~ Day N 之間，回傳對應的 dayNumber（1-based）
 * - 若為出發前、旅程結束後或日期格式無效，回傳 null
 */
export function getTripTodayDayNumber(
  startDate: string,
  daysCount: number,
  now: Date = new Date()
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((startDate || '').trim());
  if (!match) return null;
  const sy = Number.parseInt(match[1], 10);
  const sm = Number.parseInt(match[2], 10);
  const sd = Number.parseInt(match[3], 10);
  const count = Math.max(1, Math.floor(daysCount || 1));

  // 以當地曆法年／月／日轉為 UTC 零時相減，避免日光節約時間跨日誤差
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((todayUtc - startUtc) / 86_400_000);
  const matchedDay = diffDays + 1;

  if (matchedDay >= 1 && matchedDay <= count) {
    return matchedDay;
  }
  return null;
}

/**
 * 打開手帳時的預設顯示天數：
 * - 旅途進行中（今天落在旅程日期區間內）→ 自動對應今日天數 Day N
 * - 出發前或旅程結束後 → 預設 Day 1
 */
export function getDefaultTripDayNumber(
  startDate: string,
  daysCount: number,
  now: Date = new Date()
): number {
  return getTripTodayDayNumber(startDate, daysCount, now) ?? 1;
}

/**
 * 建立 Google Maps 導航網址：有填 mapUrl 則直接回傳，否則以地點名稱搜尋
 */
export function resolveGoogleMapsUrl(title: string, mapUrl?: string): string {
  const trimmed = (mapUrl || '').trim();
  if (trimmed && /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const query = trimmed || title.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
