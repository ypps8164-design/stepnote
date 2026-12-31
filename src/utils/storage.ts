import { isCountryId } from '../data/countries';
import { createSampleTrip } from '../data/sampleTrip';
import {
  DEFAULT_PACKING_ITEMS,
  type Day,
  type JournalEntry,
  type PackingItem,
  type Step,
  type Trip,
} from '../types/stepnote';
import { normalizeJournalEntry } from './journalStorage';
import { createEmptyDay, generateId, sortStepsChronologically } from './time';

export const STORAGE_KEY = 'stepnote_trips';
export const INIT_FLAG_KEY = 'stepnote_initialized';
export const WELCOME_SEEN_KEY = 'stepnote_welcome_seen';

export function createDefaultPackingList(): PackingItem[] {
  return DEFAULT_PACKING_ITEMS.map((text, idx) => ({
    id: `pack_default_${idx + 1}`,
    text,
    done: false,
  }));
}

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

/**
 * 正規化並補齊匯入或舊版手帳物件欄位，確保執行期安全
 */
export function normalizeTrip(raw: Partial<Trip>): Trip {
  const daysCount = Math.max(1, Math.min(30, Number(raw.daysCount) || raw.days?.length || 1));
  const members =
    Array.isArray(raw.members) && raw.members.length > 0
      ? raw.members.slice(0, 4).map((m) => String(m).trim()).filter(Boolean)
      : ['我'];

  const currency = String(raw.currency || 'JPY').toUpperCase();
  const baseCurrency = String(raw.baseCurrency || 'TWD').toUpperCase();
  const exchangeRate =
    currency === baseCurrency
      ? 1
      : Number(raw.exchangeRate) > 0
        ? Number(raw.exchangeRate)
        : 1;

  const rawDays = Array.isArray(raw.days) ? raw.days : [];
  const days: Day[] = [];

  for (let i = 1; i <= daysCount; i += 1) {
    const existing = rawDays.find((d) => Number(d?.dayNumber) === i) || rawDays[i - 1];
    if (!existing) {
      days.push(createEmptyDay(i));
      continue;
    }

    const steps: Step[] = Array.isArray(existing.steps)
      ? existing.steps.map((s) => ({
          id: s.id || generateId('step'),
          status: s.status === 'backup' ? 'backup' : 'must',
          category: ['spot', 'food', 'transit', 'shop'].includes(s.category)
            ? s.category
            : 'spot',
          title: String(s.title || '未命名行程'),
          startTime: String(s.startTime || '09:00'),
          durationMin: Math.max(0, Number(s.durationMin) || 60),
          mapUrl: String(s.mapUrl || ''),
          memo: String(s.memo || ''),
          travelMode: s.travelMode ? String(s.travelMode) : undefined,
          travelAfterMin: Math.max(0, Number(s.travelAfterMin) || 0),
          bufferAfterMin: Math.max(0, Number(s.bufferAfterMin) || 0),
          expense: s.expense
            ? {
                estimatedAmount:
                  s.expense.estimatedAmount !== undefined
                    ? Number(s.expense.estimatedAmount)
                    : undefined,
                actualAmount:
                  s.expense.actualAmount !== undefined
                    ? Number(s.expense.actualAmount)
                    : undefined,
                currency: String(s.expense.currency || currency),
                paidBy: String(s.expense.paidBy || members[0]),
                splitAmong:
                  Array.isArray(s.expense.splitAmong) && s.expense.splitAmong.length > 0
                    ? s.expense.splitAmong.map(String)
                    : [...members],
              }
            : undefined,
        }))
      : [];

    days.push({
      dayNumber: i,
      subtitle: String(existing.subtitle || ''),
      note: {
        hotelName: String(existing.note?.hotelName || ''),
        checkInOut: String(existing.note?.checkInOut || ''),
        hotelMapUrl: String(existing.note?.hotelMapUrl || ''),
        reminders: Array.isArray(existing.note?.reminders)
          ? existing.note.reminders.map((r) => ({
              id: r.id || generateId('rem'),
              text: String(r.text || ''),
              done: Boolean(r.done),
            }))
          : [],
      },
      steps: sortStepsChronologically(steps),
    });
  }

  return {
    id: String(raw.id || generateId('trip')),
    title: String(raw.title || '未命名旅程').trim(),
    ...(isCountryId(raw.country) ? { country: raw.country } : {}),
    startDate: String(raw.startDate || new Date().toISOString().slice(0, 10)),
    daysCount,
    members: members.length > 0 ? members : ['我'],
    currency,
    baseCurrency,
    exchangeRate,
    days,
    standaloneExpenses: Array.isArray(raw.standaloneExpenses)
      ? raw.standaloneExpenses.map((e) => ({
          id: e.id || generateId('exp'),
          title: String(e.title || '獨立花費'),
          dayNumber: e.dayNumber ? Number(e.dayNumber) : undefined,
          actualAmount: Math.max(0, Number(e.actualAmount) || 0),
          currency: String(e.currency || currency),
          paidBy: String(e.paidBy || members[0]),
          splitAmong:
            Array.isArray(e.splitAmong) && e.splitAmong.length > 0
              ? e.splitAmong.map(String)
              : [...members],
          memo: e.memo ? String(e.memo) : undefined,
          createdAt: String(e.createdAt || new Date().toISOString()),
        }))
      : [],
    settledTransfers: Array.isArray(raw.settledTransfers)
      ? raw.settledTransfers.map(String)
      : [],
    packingList: Array.isArray(raw.packingList)
      ? raw.packingList.map((p) => ({
          id: p.id || generateId('pack'),
          text: String(p.text || '').trim(),
          done: Boolean(p.done),
        })).filter((p) => Boolean(p.text))
      : createDefaultPackingList(),
    ownerId: raw.ownerId ? String(raw.ownerId) : undefined,
    memberUids: Array.isArray(raw.memberUids)
      ? raw.memberUids.map(String).filter(Boolean).slice(0, 4)
      : undefined,
    inviteCode: raw.inviteCode ? String(raw.inviteCode) : undefined,
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
}

export function loadTripsFromStorage(): Trip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const initialized = localStorage.getItem(INIT_FLAG_KEY);

    if (!raw && !initialized) {
      const seed = [normalizeTrip(createSampleTrip())];
      saveTripsToStorage(seed);
      localStorage.setItem(INIT_FLAG_KEY, '1');
      return seed;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizeTrip(item));
  } catch {
    return [];
  }
}

export function saveTripsToStorage(trips: Trip[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    localStorage.setItem(INIT_FLAG_KEY, '1');
  } catch (err) {
    console.error('儲存手帳至 localStorage 失敗:', err);
  }
}

/**
 * 複製單本手帳（深拷貝並賦予全新 ID，重設雲端共編歸屬）
 */
export function duplicateTripObject(trip: Trip): Trip {
  const cloned = JSON.parse(JSON.stringify(trip)) as Trip;
  const now = new Date().toISOString();
  return normalizeTrip({
    ...cloned,
    id: generateId('trip'),
    title: `${trip.title}（副本）`,
    ownerId: undefined,
    memberUids: undefined,
    inviteCode: undefined,
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * 單本手帳「清空重來」：保留基本資訊、旅伴與幣別匯率，清空所有行程、便條、獨立花費與結清勾選，並重置打包清單
 */
export function clearSingleTripContent(trip: Trip): Trip {
  const emptyDays: Day[] = [];
  for (let i = 1; i <= trip.daysCount; i += 1) {
    emptyDays.push(createEmptyDay(i));
  }
  return {
    ...trip,
    days: emptyDays,
    standaloneExpenses: [],
    settledTransfers: [],
    packingList: createDefaultPackingList(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 匯出單本手帳 JSON 檔案：StepNote_{旅程名稱}_{YYYYMMDD}.json（含心情手札與壓縮照片備份）
 */
export function exportTripAsJsonFile(trip: Trip, journals?: JournalEntry[]): void {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const safeTitle = trip.title.replace(/[\\/:*?"<>|\s]+/g, '_') || 'Trip';
  const filename = `StepNote_${safeTitle}_${y}${m}${d}.json`;

  const payload =
    journals && journals.length > 0 ? { ...trip, exportedJournals: journals } : trip;
  const jsonContent = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 解析匯入的 JSON 字串，支援單一 Trip 物件或 Trip[] 陣列
 */
export function parseImportedJson(jsonText: string): Trip[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 檔案格式無效，請確認是否為 StepNote 匯出的旅程檔。');
  }

  const rawList: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { stepnote_trips?: unknown[] }).stepnote_trips)
      ? (parsed as { stepnote_trips: unknown[] }).stepnote_trips
      : [parsed];

  if (rawList.length === 0) {
    throw new Error('匯入的檔案內沒有任何旅程手帳資料。');
  }

  const results: Trip[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      throw new Error('旅程資料結構不完整，缺少必要物件欄位。');
    }
    const candidate = item as Partial<Trip>;
    if (!candidate.title || !Array.isArray(candidate.days)) {
      throw new Error('檔案缺少旅程名稱（title）或每日行程（days），無法匯入。');
    }
    results.push(normalizeTrip(candidate));
  }

  return results;
}

/**
 * 從匯入的 JSON 字串中提取附帶的心情手札（exportedJournals），對應回匯入後的 trip.id
 */
export function extractImportedJournalsFromJson(
  jsonText: string,
  importedTrips: Trip[]
): JournalEntry[] {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    const rawList: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { stepnote_trips?: unknown[] }).stepnote_trips)
        ? (parsed as { stepnote_trips: unknown[] }).stepnote_trips
        : [parsed];

    const extracted: JournalEntry[] = [];
    rawList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const targetTrip = importedTrips[idx];
      if (!targetTrip) return;
      const rawJournals = (item as { exportedJournals?: unknown[] }).exportedJournals;
      if (!Array.isArray(rawJournals)) return;
      for (const j of rawJournals) {
        if (j && typeof j === 'object') {
          extracted.push(
            normalizeJournalEntry(
              { ...(j as Partial<JournalEntry>), tripId: targetTrip.id },
              targetTrip.id
            )
          );
        }
      }
    });
    return extracted;
  } catch {
    return [];
  }
}
