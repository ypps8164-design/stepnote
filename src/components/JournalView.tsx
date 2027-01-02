import {
  BookHeart,
  Camera,
  Feather,
  MapPin,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  JOURNAL_MOOD_META,
  type JournalEntry,
  type Trip,
} from '../types/stepnote';
import { useMobileViewport } from '../utils/mobileViewport';
import { getDayDateLabel } from '../utils/time';

interface JournalViewProps {
  trip: Trip;
  entries: JournalEntry[];
  currentUserUid?: string | null;
  filterDayNumber: number | 'all';
  onSelectFilterDay: (day: number | 'all') => void;
  onOpenCreate: (defaultDayNumber?: number) => void;
  onOpenEdit: (entry: JournalEntry) => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  trip,
  entries,
  currentUserUid,
  filterDayNumber,
  onSelectFilterDay,
  onOpenCreate,
  onOpenEdit,
}) => {
  const { mobileTyping } = useMobileViewport();
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    mono: boolean;
    caption: string;
  } | null>(null);

  const filteredEntries = useMemo(() => {
    if (filterDayNumber === 'all') return entries;
    return entries.filter((e) => e.dayNumber === filterDayNumber);
  }, [entries, filterDayNumber]);

  // 依天數分組呈現日系拍立得日記牆
  const groupedByDay = useMemo(() => {
    const map = new Map<number, JournalEntry[]>();
    for (const entry of filteredEntries) {
      const list = map.get(entry.dayNumber) || [];
      list.push(entry);
      map.set(entry.dayNumber, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredEntries]);

  const totalPhotosCount = useMemo(
    () => entries.reduce((sum, e) => sum + e.photos.length, 0),
    [entries]
  );

  const canEditEntry = (entry: JournalEntry): boolean => {
    if (!trip.ownerId || !currentUserUid || !entry.authorUid) return true;
    return entry.authorUid === currentUserUid || trip.ownerId === currentUserUid;
  };

  const defaultWriteDay = typeof filterDayNumber === 'number' ? filterDayNumber : undefined;

  return (
    <div className="flex-1 flex flex-col pb-28">
      {/* 頂部天數篩選列 ＋ 手札統計 */}
      <section className="bg-[#FAF9F6] border-b border-[#E2E2DF] px-4 pt-3 pb-3.5">
        <div className="flex items-baseline justify-between gap-2 mb-2.5">
          <div>
            <p className="text-[10.5px] tracking-[0.2em] uppercase text-[#666666] num-tabular">
              TRAVEL MOOD & POLAROID DIARY
            </p>
            <h2 className="font-serif-jp text-[18px] font-bold text-[#1A1A1A]">
              旅途心情手札
            </h2>
          </div>
          <span className="text-[12px] text-[#666666] num-tabular">
            共 {entries.length} 篇 · {totalPhotosCount} 張相片
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            id="tab-journal-day-all"
            onClick={() => onSelectFilterDay('all')}
            className={`shrink-0 px-3 py-1.5 border text-[12px] transition-colors cursor-pointer num-tabular ${
              filterDayNumber === 'all'
                ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                : 'bg-white border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
            }`}
          >
            全部（{entries.length}）
          </button>

          {trip.days.map((day) => {
            const count = entries.filter((e) => e.dayNumber === day.dayNumber).length;
            const active = filterDayNumber === day.dayNumber;
            return (
              <button
                key={day.dayNumber}
                type="button"
                id={`tab-journal-day-${day.dayNumber}`}
                onClick={() => onSelectFilterDay(day.dayNumber)}
                className={`shrink-0 px-3 py-1.5 border text-[12px] transition-colors cursor-pointer num-tabular ${
                  active
                    ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                    : 'bg-white border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                }`}
              >
                Day {day.dayNumber}
                {count > 0 ? `（${count}）` : ''}
              </button>
            );
          })}
        </div>
      </section>

      {/* 手札卡片主體 */}
      <section className="px-4 pt-5 space-y-6">
        {filteredEntries.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E2DF] bg-white py-11 px-6 text-center space-y-3.5">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#FAF9F6] border border-[#E2E2DF] flex items-center justify-center text-[#1A1A1A]">
              <BookHeart className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif-jp text-[16px] font-semibold text-[#1A1A1A]">
                {filterDayNumber === 'all'
                  ? '這冊手帳還沒有寫下心情手札'
                  : `Day ${filterDayNumber} 尚未寫下心情手札`}
              </h3>
              <p className="text-[12.5px] text-[#666666] leading-relaxed max-w-xs mx-auto">
                旅途中遇到喜歡的街角、難忘的一餐或小插曲，隨時用幾句話與拍立得相片收進手札；也能直接從「步履」行程卡點「寫手札」自動帶入景點。
              </p>
            </div>
            <button
              type="button"
              id="btn-empty-write-journal"
              onClick={() => onOpenCreate(defaultWriteDay)}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1A1A1A] text-white text-[13px] font-semibold hover:bg-[#333333] cursor-pointer"
            >
              <Feather className="w-4 h-4" strokeWidth={1.8} />
              寫下第一篇心情手札
            </button>
          </div>
        ) : (
          groupedByDay.map(([dayNum, dayEntries]) => {
            const dayObj = trip.days.find((d) => d.dayNumber === dayNum);
            return (
              <div key={dayNum} className="space-y-3">
                {/* 當日章節標頭 */}
                <div className="flex items-baseline justify-between border-b border-[#E2E2DF] pb-1.5">
                  <div className="flex items-baseline gap-2">
                    <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px] font-semibold num-tabular">
                      Day {dayNum}
                    </span>
                    <span className="text-[12.5px] font-semibold text-[#1A1A1A] num-tabular">
                      {getDayDateLabel(trip.startDate, dayNum)}
                    </span>
                    {dayObj?.subtitle && (
                      <span className="font-serif-jp text-[13px] text-[#666666] truncate">
                        · {dayObj.subtitle}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#A3A3A3] num-tabular shrink-0">
                    {dayEntries.length} 篇
                  </span>
                </div>

                {/* 拍立得與手札卡片列表 */}
                <div className="space-y-3.5">
                  {dayEntries.map((entry) => {
                    const moodMeta = JOURNAL_MOOD_META[entry.mood] || JOURNAL_MOOD_META.chill;
                    const isMono = entry.photoFilter === 'mono';
                    const editable = canEditEntry(entry);

                    return (
                      <article
                        key={entry.id}
                        id={`journal-card-${entry.id}`}
                        className="bg-white border border-[#E2E2DF] p-4 space-y-3 transition-colors hover:border-[#1A1A1A]/50"
                      >
                        {/* 頂部時間、地點與心情印章 */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#666666] num-tabular">
                              <span className="font-semibold text-[#1A1A1A]">{entry.time}</span>
                              {trip.members.length > 1 && (
                                <>
                                  <span>·</span>
                                  <span>{entry.author} 記</span>
                                </>
                              )}
                            </div>

                            {entry.locationTitle && (
                              <div className="flex items-center gap-1 text-[13.5px] font-semibold text-[#1A1A1A]">
                                <MapPin className="w-3.5 h-3.5 text-[#1A1A1A] shrink-0" strokeWidth={1.7} />
                                <span className="break-words">{entry.locationTitle}</span>
                              </div>
                            )}
                          </div>

                          {/* 日系極簡線框心情印記 */}
                          <span className="shrink-0 px-2 py-0.5 border border-[#1A1A1A] bg-[#FAF9F6] font-serif-jp text-[11px] font-semibold tracking-wider text-[#1A1A1A]">
                            {moodMeta.stamp}
                          </span>
                        </div>

                        {/* 拍立得白邊相紙區塊（1 張滿版相紙、2～3 張並排相紙） */}
                        {entry.photos.length > 0 && (
                          <div className="p-2.5 pb-3.5 bg-[#FAF9F6] border border-[#E2E2DF]">
                            <div
                              className={
                                entry.photos.length === 1
                                  ? 'grid grid-cols-1'
                                  : entry.photos.length === 2
                                    ? 'grid grid-cols-2 gap-2'
                                    : 'grid grid-cols-3 gap-2'
                              }
                            >
                              {entry.photos.map((src, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() =>
                                    setLightboxPhoto({
                                      src,
                                      mono: isMono,
                                      caption:
                                        entry.locationTitle ||
                                        `Day ${entry.dayNumber} · ${entry.time}`,
                                    })
                                  }
                                  className={`block w-full overflow-hidden bg-white p-1 border border-[#E2E2DF] cursor-pointer ${
                                    entry.photos.length === 1 ? 'aspect-[4/3]' : 'aspect-square'
                                  }`}
                                >
                                  <img
                                    src={src}
                                    alt={entry.locationTitle || '旅途相片'}
                                    className={`w-full h-full object-cover ${
                                      isMono ? 'grayscale contrast-110' : ''
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[10.5px] text-[#A3A3A3] num-tabular px-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Camera className="w-3 h-3" strokeWidth={1.6} />
                                {isMono ? 'MONOCHROME FILM' : 'NATURAL FILM'}
                              </span>
                              <span>
                                DAY {entry.dayNumber} · {entry.time}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* 心情文字隨筆 */}
                        {entry.content && (
                          <p className="text-[14px] text-[#1A1A1A] leading-[1.85] whitespace-pre-wrap break-words font-serif-jp">
                            {entry.content}
                          </p>
                        )}

                        {/* 底部編輯按鈕 */}
                        {editable && (
                          <div className="pt-2 border-t border-[#E2E2DF] flex justify-end">
                            <button
                              type="button"
                              id={`btn-edit-journal-${entry.id}`}
                              onClick={() => onOpenEdit(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11.5px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" strokeWidth={1.6} />
                              編輯手札
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* 底部固定列：快速新增手札 */}
      <footer
        className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-[#FAF9F6]/95 backdrop-blur-xs border-t border-[#E2E2DF] px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 ${
          mobileTyping ? 'hidden' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="text-[11px] text-[#666666]">隨身旅途記憶</div>
          <div className="text-[13px] font-semibold text-[#1A1A1A] truncate num-tabular">
            已收錄 {entries.length} 篇手札 · {totalPhotosCount} 張拍立得
          </div>
        </div>

        <button
          type="button"
          id="btn-add-journal"
          onClick={() => onOpenCreate(defaultWriteDay)}
          className="shrink-0 h-11 px-4 rounded-xl bg-[#1A1A1A] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          寫心情手札
        </button>
      </footer>

      {/* 點擊相片放大檢視燈箱 */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-[440px] w-full bg-white p-3 pb-4 border border-[#E2E2DF] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif-jp text-[13px] font-semibold text-[#1A1A1A] truncate">
                {lightboxPhoto.caption}
              </span>
              <button
                type="button"
                aria-label="關閉相片檢視"
                onClick={() => setLightboxPhoto(null)}
                className="p-1 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto.src}
              alt={lightboxPhoto.caption}
              className={`w-full max-h-[70dvh] object-contain bg-[#FAF9F6] ${
                lightboxPhoto.mono ? 'grayscale contrast-110' : ''
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
