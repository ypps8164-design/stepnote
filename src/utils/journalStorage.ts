import {
  JOURNAL_MOODS,
  type JournalEntry,
  type JournalMood,
  type JournalPhotoFilter,
} from '../types/stepnote';
import { generateId, parseTimeToMinutes } from './time';

const DB_NAME = 'stepnote_journals_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'journals';
const TRIP_INDEX = 'by_trip';

export const MAX_JOURNAL_PHOTOS = 3;
export const MAX_PHOTO_DATA_URL_LENGTH = 180000; // 單張 base64 字元上限（約 130KB 內，確保 3 張遠小於 Firestore 1MiB）

// 無 IndexedDB 環境（如 Vitest Node 測試或隱私限制模式）的記憶體備援
const memoryFallbackStore = new Map<string, JournalEntry>();

export function isValidJournalMood(val: unknown): val is JournalMood {
  return typeof val === 'string' && JOURNAL_MOODS.includes(val as JournalMood);
}

export function isValidPhotoDataUrl(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    val.length >= 20 &&
    val.length <= MAX_PHOTO_DATA_URL_LENGTH + 5000 &&
    /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(val)
  );
}

export function normalizeJournalEntry(
  raw: Partial<JournalEntry>,
  fallbackTripId?: string
): JournalEntry {
  const now = new Date().toISOString();
  const safeIdRaw = String(raw.id || '').trim();
  const id = /^[a-zA-Z0-9_-]{1,80}$/.test(safeIdRaw) ? safeIdRaw : generateId('jnl');
  const tripId = String(raw.tripId || fallbackTripId || '').trim();
  const dayNumber = Math.max(1, Math.min(30, Math.trunc(Number(raw.dayNumber) || 1)));
  const rawTime = String(raw.time || '12:00').trim();
  const time = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '12:00';
  const locationTitle = String(raw.locationTitle || '').trim().slice(0, 120);
  const rawStepId = raw.stepId ? String(raw.stepId).trim().slice(0, 80) : '';
  const stepId = /^[a-zA-Z0-9_-]{1,80}$/.test(rawStepId) ? rawStepId : undefined;
  const mood: JournalMood = isValidJournalMood(raw.mood) ? raw.mood : 'chill';
  const author = String(raw.author || '我').trim().slice(0, 40) || '我';
  const authorUid = raw.authorUid ? String(raw.authorUid).trim().slice(0, 128) : undefined;
  const content = String(raw.content || '').trim().slice(0, 3000);
  const photoFilter: JournalPhotoFilter = raw.photoFilter === 'mono' ? 'mono' : 'color';
  const photos = Array.isArray(raw.photos)
    ? raw.photos.filter(isValidPhotoDataUrl).slice(0, MAX_JOURNAL_PHOTOS)
    : [];

  return {
    id,
    tripId,
    dayNumber,
    time,
    locationTitle,
    ...(stepId ? { stepId } : {}),
    mood,
    author,
    ...(authorUid ? { authorUid } : {}),
    content,
    photos,
    photoFilter,
    createdAt: String(raw.createdAt || now),
    updatedAt: String(raw.updatedAt || now),
  };
}

/**
 * 依天數（Day 1 → Day N）、當日時間（HH:mm）與建立時間排序心情手札
 */
export function sortJournalEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
    const tDiff = parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time);
    if (tDiff !== 0) return tDiff;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openJournalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex(TRIP_INDEX, 'tripId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadJournalsForTripLocal(tripId: string): Promise<JournalEntry[]> {
  if (!tripId) return [];
  if (!hasIndexedDb()) {
    const items = Array.from(memoryFallbackStore.values()).filter((e) => e.tripId === tripId);
    return sortJournalEntries(items);
  }

  try {
    const db = await openJournalDb();
    return await new Promise<JournalEntry[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index(TRIP_INDEX);
      const req = index.getAll(tripId);
      req.onsuccess = () => {
        const rawList = Array.isArray(req.result) ? (req.result as Partial<JournalEntry>[]) : [];
        const normalized = rawList.map((item) => normalizeJournalEntry(item, tripId));
        resolve(sortJournalEntries(normalized));
      };
      req.onerror = () => resolve([]);
      tx.oncomplete = () => db.close();
    });
  } catch {
    const items = Array.from(memoryFallbackStore.values()).filter((e) => e.tripId === tripId);
    return sortJournalEntries(items);
  }
}

export async function saveJournalEntryLocal(entry: JournalEntry): Promise<JournalEntry> {
  const normalized = normalizeJournalEntry(entry, entry.tripId);
  memoryFallbackStore.set(normalized.id, normalized);

  if (!hasIndexedDb()) return normalized;

  try {
    const db = await openJournalDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(normalized);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // memoryFallbackStore already holds the entry
  }

  return normalized;
}

export async function saveJournalEntriesBatchLocal(entries: JournalEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const normalizedList = entries.map((e) => normalizeJournalEntry(e, e.tripId));
  for (const item of normalizedList) {
    memoryFallbackStore.set(item.id, item);
  }

  if (!hasIndexedDb()) return;

  try {
    const db = await openJournalDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of normalizedList) {
        store.put(item);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore
  }
}

export async function deleteJournalEntryLocal(entryId: string): Promise<void> {
  memoryFallbackStore.delete(entryId);
  if (!hasIndexedDb()) return;

  try {
    const db = await openJournalDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(entryId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export async function deleteJournalsForTripLocal(tripId: string): Promise<void> {
  const existing = await loadJournalsForTripLocal(tripId);
  for (const item of existing) {
    memoryFallbackStore.delete(item.id);
  }
  if (!hasIndexedDb() || existing.length === 0) return;

  try {
    const db = await openJournalDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of existing) {
        store.delete(item.id);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

/**
 * 當本機離線建立的手帳首次上傳雲端並取得新 cloudTripId 時，一併搬移本機手札的 tripId
 */
export async function migrateJournalsTripIdLocal(
  oldTripId: string,
  newTripId: string
): Promise<JournalEntry[]> {
  if (!oldTripId || !newTripId || oldTripId === newTripId) {
    return loadJournalsForTripLocal(newTripId || oldTripId);
  }
  const existing = await loadJournalsForTripLocal(oldTripId);
  if (existing.length === 0) return [];

  const migrated = existing.map((entry) => ({
    ...entry,
    tripId: newTripId,
  }));
  await saveJournalEntriesBatchLocal(migrated);
  return sortJournalEntries(migrated);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('無法讀取此圖片檔案，請改選 JPG、PNG 或 WebP 照片。'));
    };
    img.src = url;
  });
}

function renderCompressedDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): string {
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;
  const ratio = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * ratio));
  const targetH = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器不支援圖片縮圖處理。');
  }
  // 預填和紙白底，避免透明 PNG 轉 JPEG 時變黑底
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 在瀏覽器端將手機原圖自動壓縮為精緻手帳相片（長邊 <= 1024px，單張 <= ~130KB），
 * 離線與跨裝置雲端同步皆快速順暢。
 */
export async function compressJournalPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('請選擇圖片格式檔案（JPG、PNG、WebP 或 HEIC 轉檔照片）。');
  }

  const img = await loadImageElement(file);
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1024, quality: 0.76 },
    { maxDim: 880, quality: 0.68 },
    { maxDim: 720, quality: 0.6 },
    { maxDim: 560, quality: 0.52 },
  ];

  for (const attempt of attempts) {
    const dataUrl = renderCompressedDataUrl(img, attempt.maxDim, attempt.quality);
    if (dataUrl.length <= MAX_PHOTO_DATA_URL_LENGTH) {
      return dataUrl;
    }
  }

  const smallest = renderCompressedDataUrl(img, 480, 0.48);
  if (smallest.length > MAX_PHOTO_DATA_URL_LENGTH) {
    throw new Error('照片檔案過大，請裁切或改選另一張照片。');
  }
  return smallest;
}
