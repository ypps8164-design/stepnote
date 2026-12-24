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
 * 新增一站預設開始時間：
 * 若當日已有必去行程，自動帶入「最後一站結束時間 + 30 分鐘」；否則預設 "09:00"
 */
export function getDefaultNextStartTime(steps: Step[]): string {
  const mustSteps = steps.filter((s) => s.status === 'must');
  if (mustSteps.length === 0) return '09:00';
  const lastStep = mustSteps[mustSteps.length - 1];
  const suggestedMin = getStepEndMinutes(lastStep) + 30;
  return formatMinutesToInputTime(Math.min(23 * 60 + 30, suggestedMin));
}

/**
 * 上下移動必去行程並自動順延重算兩站開始時間：
 * 互換後的新前站繼承原前站的開始時間 T0；
 * 新後站開始時間 = T0 + 新前站停留時間 + 新前站移動時間 + 新前站緩衝時間
 */
export function moveMustStepWithCascade(
  steps: Step[],
  stepId: string,
  direction: 'up' | 'down'
): Step[] {
  const mustIndices: number[] = [];
  steps.forEach((s, idx) => {
    if (s.status === 'must') mustIndices.push(idx);
  });

  const posInMust = mustIndices.findIndex((idx) => steps[idx].id === stepId);
  if (posInMust === -1) return steps;

  const targetPosInMust = direction === 'up' ? posInMust - 1 : posInMust + 1;
  if (targetPosInMust < 0 || targetPosInMust >= mustIndices.length) return steps;

  const firstIdx = Math.min(mustIndices[posInMust], mustIndices[targetPosInMust]);
  const secondIdx = Math.max(mustIndices[posInMust], mustIndices[targetPosInMust]);

  const originalFirst = steps[firstIdx];
  const originalSecond = steps[secondIdx];

  const anchorStartMin = parseTimeToMinutes(originalFirst.startTime);
  const newFirstStart = formatMinutesToInputTime(anchorStartMin);

  const newFirstDuration = Math.max(0, originalSecond.durationMin || 0);
  const newFirstGap =
    Math.max(0, originalSecond.travelAfterMin || 0) +
    Math.max(0, originalSecond.bufferAfterMin || 0);

  const newSecondStartMin = anchorStartMin + newFirstDuration + newFirstGap;
  const newSecondStart = formatMinutesToInputTime(newSecondStartMin);

  const nextSteps = [...steps];
  nextSteps[firstIdx] = {
    ...originalSecond,
    startTime: newFirstStart,
  };
  nextSteps[secondIdx] = {
    ...originalFirst,
    startTime: newSecondStart,
  };

  return nextSteps;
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
  return nextSteps;
}

/**
 * 將備案直接插入主時間軸（依開始時間排入必去清單對應位置）
 */
export function insertBackupIntoTimeline(steps: Step[], backupId: string): Step[] {
  const backupStep = steps.find((s) => s.id === backupId && s.status === 'backup');
  if (!backupStep) return steps;

  const startTime = backupStep.startTime || getDefaultNextStartTime(steps);
  const promoted: Step = {
    ...backupStep,
    status: 'must',
    startTime,
  };

  const remaining = steps.filter((s) => s.id !== backupId);
  const mustList = remaining.filter((s) => s.status === 'must');
  const backupList = remaining.filter((s) => s.status === 'backup');

  const promotedStartMin = parseTimeToMinutes(promoted.startTime);
  const insertAt = mustList.findIndex((s) => parseTimeToMinutes(s.startTime) > promotedStartMin);
  if (insertAt === -1) {
    mustList.push(promoted);
  } else {
    mustList.splice(insertAt, 0, promoted);
  }

  return [...mustList, ...backupList];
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
