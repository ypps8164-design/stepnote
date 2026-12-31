import {
  Camera,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import {
  JOURNAL_MOODS,
  JOURNAL_MOOD_META,
  type JournalEntry,
  type JournalMood,
  type JournalPhotoFilter,
  type Trip,
} from '../types/stepnote';
import {
  compressJournalPhoto,
  MAX_JOURNAL_PHOTOS,
} from '../utils/journalStorage';
import { isCoarseTouchDevice } from '../utils/mobileViewport';
import { generateId, getDayDateLabel } from '../utils/time';
import { MobileModalSheet } from './MobileModalSheet';

export interface JournalDraftPrefill {
  dayNumber: number;
  time?: string;
  locationTitle?: string;
  stepId?: string;
}

interface JournalFormModalProps {
  open: boolean;
  trip: Trip;
  defaultDayNumber: number;
  initialEntry?: JournalEntry | null;
  prefill?: JournalDraftPrefill | null;
  onClose: () => void;
  onSave: (entry: JournalEntry) => void;
  onDelete?: (entryId: string) => void;
}

function getCurrentTimeHHmm(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const JournalFormModal: React.FC<JournalFormModalProps> = (props) => {
  if (!props.open) return null;
  return <JournalFormInner {...props} />;
};

const JournalFormInner: React.FC<JournalFormModalProps> = ({
  trip,
  defaultDayNumber,
  initialEntry,
  prefill,
  onClose,
  onSave,
  onDelete,
}) => {
  const [shouldDesktopAutofocus] = useState(() => !initialEntry && !isCoarseTouchDevice());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dayNumber, setDayNumber] = useState<number>(
    initialEntry?.dayNumber ?? prefill?.dayNumber ?? defaultDayNumber ?? 1
  );
  const [time, setTime] = useState<string>(
    initialEntry?.time || prefill?.time || getCurrentTimeHHmm()
  );
  const [locationTitle, setLocationTitle] = useState<string>(
    initialEntry?.locationTitle ?? prefill?.locationTitle ?? ''
  );
  const [stepId, setStepId] = useState<string | undefined>(
    initialEntry?.stepId ?? prefill?.stepId
  );
  const [mood, setMood] = useState<JournalMood>(initialEntry?.mood ?? 'chill');
  const [author, setAuthor] = useState<string>(() => {
    if (initialEntry?.author && trip.members.includes(initialEntry.author)) {
      return initialEntry.author;
    }
    return initialEntry?.author || trip.members[0] || '我';
  });
  const [content, setContent] = useState<string>(initialEntry?.content ?? '');
  const [photos, setPhotos] = useState<string[]>(() => initialEntry?.photos ?? []);
  const [photoFilter, setPhotoFilter] = useState<JournalPhotoFilter>(
    initialEntry?.photoFilter ?? 'color'
  );
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 當日已排定的景點快選（方便未從行程卡點進來時也能一鍵帶入景點名）
  const selectedDayObj = trip.days.find((d) => d.dayNumber === dayNumber);
  const daySteps = selectedDayObj?.steps ?? [];

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_JOURNAL_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`每篇心情手札最多可附 ${MAX_JOURNAL_PHOTOS} 張精選照片。`);
      e.target.value = '';
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    setCompressing(true);
    setErrorMsg('');

    try {
      const added: string[] = [];
      for (const file of files) {
        const compressed = await compressJournalPhoto(file);
        added.push(compressed);
      }
      setPhotos((prev) => [...prev, ...added].slice(0, MAX_JOURNAL_PHOTOS));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '照片處理失敗，請改選其他圖片。');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && photos.length === 0) {
      setErrorMsg('請寫下一點當下的心情文字，或至少附上 1 張照片。');
      return;
    }

    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: initialEntry?.id || generateId('jnl'),
      tripId: trip.id,
      dayNumber,
      time: time || '12:00',
      locationTitle: locationTitle.trim(),
      ...(stepId ? { stepId } : {}),
      mood,
      author: author.trim() || trip.members[0] || '我',
      ...(initialEntry?.authorUid ? { authorUid: initialEntry.authorUid } : {}),
      content: content.trim(),
      photos,
      photoFilter,
      createdAt: initialEntry?.createdAt || now,
      updatedAt: now,
    };

    onSave(entry);
    onClose();
  };

  const footerContent = (
    <div className="flex items-center gap-2">
      {initialEntry && onDelete && (
        <button
          type="button"
          id="btn-delete-journal"
          onClick={() => {
            onDelete(initialEntry.id);
            onClose();
          }}
          className="py-2.5 px-3 rounded-lg bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[#666666] hover:text-[#1A1A1A] text-[13px] inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
          刪除
        </button>
      )}

      <button
        type="button"
        onClick={onClose}
        className="flex-1 py-2.5 px-4 rounded-lg bg-white border border-[#E2E2DF] text-[#666666] text-[14px] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
      >
        取消
      </button>

      <button
        type="submit"
        id="btn-save-journal"
        disabled={compressing}
        className="flex-1 py-2.5 px-4 rounded-lg bg-[#1A1A1A] text-white text-[14px] font-semibold hover:bg-[#333333] disabled:opacity-50 cursor-pointer"
      >
        {initialEntry ? '儲存手札' : '收進手札'}
      </button>
    </div>
  );

  return (
    <MobileModalSheet
      titleId="journal-form-title"
      title={initialEntry ? '編輯心情手札' : '寫下旅途心情手札'}
      eyebrow="TRAVEL MOOD & POLAROID JOURNAL"
      onClose={onClose}
      onSubmitForm={handleSubmit}
      footer={footerContent}
    >
      <div className="space-y-4">
        {/* 1. 心情印記（6 款日系極簡印章） */}
        <div>
          <label className="block text-[12px] font-medium text-[#666666] mb-1.5">
            當下心情印記
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {JOURNAL_MOODS.map((m) => {
              const active = mood === m;
              const meta = JOURNAL_MOOD_META[m];
              return (
                <button
                  key={m}
                  type="button"
                  id={`btn-mood-${m}`}
                  onClick={() => setMood(m)}
                  className={`py-2 px-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                      : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A]'
                  }`}
                >
                  <div className="text-[12.5px] font-serif-jp font-semibold leading-tight">
                    {meta.label}
                  </div>
                  <div
                    className={`text-[10px] truncate mt-0.5 ${
                      active ? 'text-white/75' : 'text-[#666666]'
                    }`}
                  >
                    {meta.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. 天數、時間與旅伴署名 */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="select-journal-day"
              className="block text-[12px] font-medium text-[#666666] mb-1"
            >
              所屬天數
            </label>
            <select
              id="select-journal-day"
              value={dayNumber}
              onChange={(e) => {
                setDayNumber(Number.parseInt(e.target.value, 10));
                setStepId(undefined);
              }}
              className="w-full min-h-[42px] px-2.5 py-2 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A] num-tabular"
            >
              {trip.days.map((d) => (
                <option key={d.dayNumber} value={d.dayNumber}>
                  Day {d.dayNumber} · {getDayDateLabel(trip.startDate, d.dayNumber)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="input-journal-time"
              className="block text-[12px] font-medium text-[#666666] mb-1"
            >
              記錄時間
            </label>
            <input
              id="input-journal-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13.5px] text-[#1A1A1A] num-tabular"
            />
          </div>
        </div>

        {/* 多位旅伴署名切換 */}
        {trip.members.length > 1 && (
          <div>
            <span className="block text-[12px] font-medium text-[#666666] mb-1.5">
              撰寫旅伴署名
            </span>
            <div className="flex flex-wrap gap-1.5">
              {trip.members.map((m) => {
                const selected = author === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAuthor(m)}
                    className={`px-3 py-1 rounded-md text-[12px] border cursor-pointer ${
                      selected
                        ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                        : 'bg-white border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. 所在景點／地點（支援快選當日行程站點） */}
        <div>
          <label
            htmlFor="input-journal-location"
            className="flex items-center gap-1 text-[12px] font-medium text-[#1A1A1A] mb-1"
          >
            <MapPin className="w-3.5 h-3.5 text-[#666666]" strokeWidth={1.6} />
            所在景點或地點（選填）
          </label>
          <div className="relative flex items-center">
            <input
              id="input-journal-location"
              type="text"
              enterKeyHint="done"
              value={locationTitle}
              onChange={(e) => setLocationTitle(e.target.value)}
              placeholder="例如：隅田川步道、轉角咖啡館..."
              className="w-full px-3 py-2.5 pr-8 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13.5px] text-[#1A1A1A] placeholder:text-[#A3A3A3]"
            />
            {locationTitle && (
              <button
                type="button"
                aria-label="清除地點"
                onClick={() => {
                  setLocationTitle('');
                  setStepId(undefined);
                }}
                className="absolute right-2 p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {daySteps.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5">
              <span className="text-[11px] text-[#666666] shrink-0">帶入本日行程：</span>
              {daySteps.map((s) => {
                const isPicked = locationTitle === s.title;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setLocationTitle(s.title);
                      setStepId(s.id);
                    }}
                    className={`shrink-0 px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                      isPicked
                        ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                        : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                    }`}
                  >
                    {s.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. 心情隨筆文字 */}
        <div>
          <label
            htmlFor="textarea-journal-content"
            className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
          >
            旅途隨筆與心情紀錄
          </label>
          <textarea
            id="textarea-journal-content"
            rows={4}
            autoFocus={shouldDesktopAutofocus}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="寫下剛才發生的小事、吃到的味道，或是此刻想記住的心情..."
            className="w-full px-3 py-2.5 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A] leading-relaxed placeholder:text-[#A3A3A3]"
          />
        </div>

        {/* 5. 拍立得相片（1～3 張）＋ 原色／黑白底片濾鏡切換 */}
        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#1A1A1A]" strokeWidth={1.7} />
              <span className="text-[12.5px] font-medium text-[#1A1A1A] num-tabular">
                隨手拍立得（{photos.length}/{MAX_JOURNAL_PHOTOS}）
              </span>
            </div>

            {/* 原色 ／ 黑白底片濾鏡切換 */}
            <div className="inline-flex rounded-md overflow-hidden border border-[#1A1A1A] bg-white text-[11px]">
              <button
                type="button"
                id="btn-filter-color"
                onClick={() => setPhotoFilter('color')}
                className={`px-2.5 py-1 border-r border-[#1A1A1A] cursor-pointer ${
                  photoFilter === 'color'
                    ? 'bg-[#1A1A1A] text-white font-medium'
                    : 'bg-white text-[#1A1A1A]'
                }`}
              >
                自然原色
              </button>
              <button
                type="button"
                id="btn-filter-mono"
                onClick={() => setPhotoFilter('mono')}
                className={`px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer ${
                  photoFilter === 'mono'
                    ? 'bg-[#1A1A1A] text-white font-medium'
                    : 'bg-white text-[#1A1A1A]'
                }`}
              >
                <Sparkles className="w-3 h-3" strokeWidth={1.7} />
                黑白底片
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            id="input-journal-photos"
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />

          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative bg-white p-1.5 pb-3 border border-[#E2E2DF]"
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#F0EFEA]">
                    <img
                      src={src}
                      alt={`手札照片 ${idx + 1}`}
                      className={`w-full h-full object-cover transition-all ${
                        photoFilter === 'mono' ? 'grayscale contrast-110' : ''
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`移除第 ${idx + 1} 張照片`}
                    onClick={() => handleRemovePhoto(idx)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1A1A1A] text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {photos.length < MAX_JOURNAL_PHOTOS && (
            <button
              type="button"
              id="btn-pick-journal-photo"
              disabled={compressing}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-3 rounded-lg bg-white border border-dashed border-[#1A1A1A] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6] disabled:opacity-60 cursor-pointer"
            >
              {compressing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在輕量化壓縮相片...
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" strokeWidth={1.7} />
                  拍照或從相簿選取照片（自動輕量縮圖）
                </>
              )}
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-[#1A1A1A] text-white text-[12px]">
            ! {errorMsg}
          </div>
        )}
      </div>
    </MobileModalSheet>
  );
};
