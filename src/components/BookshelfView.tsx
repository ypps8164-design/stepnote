import { BookOpen, Copy, FileUp, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { Trip } from '../types/stepnote';
import { usePwaOfflineStatus } from '../utils/pwa';
import { formatTripDateRange } from '../utils/time';

interface BookshelfViewProps {
  trips: Trip[];
  onSelectTrip: (tripId: string) => void;
  onOpenCreateModal: () => void;
  onDuplicateTrip: (tripId: string) => void;
  onRequestDeleteTrip: (trip: Trip) => void;
  onImportFileContent: (jsonText: string) => void;
  onGoHome: () => void;
  onOpenWelcome: () => void;
}

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  trips,
  onSelectTrip,
  onOpenCreateModal,
  onDuplicateTrip,
  onRequestDeleteTrip,
  onImportFileContent,
  onGoHome,
  onOpenWelcome,
}) => {
  const [openMenuTripId, setOpenMenuTripId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isOnline, swReady } = usePwaOfflineStatus();

  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuTripId(null);
    if (openMenuTripId) {
      window.addEventListener('click', handleOutsideClick);
    }
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openMenuTripId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportFileContent(reader.result);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="flex flex-col min-h-dvh bg-[#FAF9F6]">
      {/* 頂部標題區（點擊 Logo 可返回品牌形象首頁） */}
      <header className="px-5 pt-7 pb-5 border-b border-[#E2E2DF]">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            id="btn-bookshelf-home"
            onClick={onGoHome}
            title="返回步旅品牌首頁"
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <img
              src="/logo-mark.png"
              alt="步旅 StepNote Logo"
              className="w-11 h-11 object-contain shrink-0 group-hover:opacity-90 transition-opacity"
            />
            <div>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#666666] num-tabular">
                POCKET TRAVEL JOURNAL
              </p>
              <h1 className="font-serif-jp text-[23px] font-bold text-[#1A1A1A] tracking-wide leading-tight">
                步旅 StepNote
              </h1>
            </div>
          </button>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <span className="text-[12px] text-[#666666] border border-[#E2E2DF] bg-white px-2.5 py-0.5 num-tabular">
              共 {trips.length} 冊
            </span>
            <div className="flex items-center gap-2 text-[11px] text-[#666666]">
              <button
                type="button"
                onClick={onGoHome}
                className="hover:text-[#1A1A1A] underline cursor-pointer"
              >
                首頁
              </button>
              <span className="text-[#E2E2DF]">|</span>
              <button
                type="button"
                id="btn-bookshelf-welcome"
                onClick={onOpenWelcome}
                className="hover:text-[#1A1A1A] underline cursor-pointer"
              >
                歡迎扉頁
              </button>
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <p className="text-[12.5px] text-[#666666] truncate">
            隨身旅遊手帳書架 · 翻開步履與旅費分帳
          </p>
          <span
            id="pwa-offline-badge"
            className="shrink-0 inline-flex items-center gap-1 text-[11px] text-[#666666]"
            title="本機 localStorage 儲存與 Service Worker 離線快取狀態"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !isOnline
                  ? 'border border-[#1A1A1A] bg-white'
                  : swReady
                    ? 'bg-[#1A1A1A]'
                    : 'bg-[#A3A3A3]'
              }`}
            />
            {!isOnline
              ? '離線瀏覽中'
              : swReady
                ? '離線可用已就緒'
                : '本機儲存中'}
          </span>
        </div>
      </header>

      {/* 旅程卡片列表 */}
      <main className="flex-1 px-5 py-5 pb-36">
        {trips.length === 0 ? (
          <div className="border border-dashed border-[#A3A3A3] bg-white/60 px-6 py-14 text-center mt-4">
            <BookOpen className="w-7 h-7 text-[#A3A3A3] mx-auto mb-3" strokeWidth={1.4} />
            <p className="font-serif-jp text-[16px] text-[#1A1A1A] mb-1.5">
              書架上尚無旅程手帳
            </p>
            <p className="text-[13px] text-[#666666] leading-relaxed">
              點擊下方「＋ 新建手帳」展開下一趟自由行規劃，或匯入旅伴分享的 .json 旅程檔。
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {trips.map((trip, index) => {
              const totalSteps = trip.days.reduce(
                (acc, d) => acc + d.steps.filter((s) => s.status === 'must').length,
                0
              );
              const isMenuOpen = openMenuTripId === trip.id;

              return (
                <article
                  key={trip.id}
                  id={`trip-card-${trip.id}`}
                  onClick={() => onSelectTrip(trip.id)}
                  className="relative bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] transition-colors p-4 cursor-pointer group"
                >
                  {/* 左側極細書背裝飾線 */}
                  <div className="absolute left-0 top-3 bottom-3 w-[3px] bg-[#1A1A1A] opacity-85 group-hover:opacity-100 transition-opacity" />

                  <div className="pl-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block text-[11px] text-[#A3A3A3] tracking-wider num-tabular mb-0.5">
                          NO.{String(index + 1).padStart(2, '0')}
                        </span>
                        <h2 className="font-serif-jp text-[18px] font-semibold text-[#1A1A1A] leading-snug break-words">
                          {trip.title}
                        </h2>
                      </div>

                      {/* 右上角更多選單 */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          id={`trip-menu-btn-${trip.id}`}
                          aria-label={`${trip.title} 更多操作`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuTripId(isMenuOpen ? null : trip.id);
                          }}
                          className="p-1.5 text-[#666666] hover:text-[#1A1A1A] hover:bg-[#FAF9F6] border border-transparent hover:border-[#E2E2DF] transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" strokeWidth={1.6} />
                        </button>

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-9 z-30 w-36 bg-white border border-[#1A1A1A] py-1 animate-fade-in"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuTripId(null);
                                onDuplicateTrip(trip.id);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                              複製旅程
                            </button>
                            <div className="border-t border-[#E2E2DF]" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuTripId(null);
                                onRequestDeleteTrip(trip);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                              刪除旅程
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 日期區間與總天數 */}
                    <p className="text-[13px] text-[#666666] mt-2 num-tabular">
                      {formatTripDateRange(trip.startDate, trip.daysCount)}
                    </p>

                    {/* 底部資訊列：旅伴與行程統計 */}
                    <div className="mt-3 pt-2.5 border-t border-[#E2E2DF] flex items-center justify-between text-[12px] text-[#666666]">
                      <span className="truncate pr-2">
                        <strong className="font-medium text-[#1A1A1A] num-tabular">
                          {trip.members.length} 人同行
                        </strong>
                        {' · '}
                        {trip.members.join('、')}
                      </span>
                      <span className="shrink-0 text-[11px] px-2 py-0.5 border border-[#E2E2DF] bg-[#FAF9F6] text-[#666666] num-tabular">
                        {trip.currency} · {totalSteps} 站
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* 底部操作區 */}
      <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-[#FAF9F6]/95 backdrop-blur-xs border-t border-[#E2E2DF] px-5 pt-3.5 pb-[calc(14px+env(safe-area-inset-bottom))] z-20">
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            id="btn-create-trip"
            onClick={onOpenCreateModal}
            className="w-full py-3 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.8} />
            新建手帳
          </button>

          <button
            type="button"
            id="btn-import-json"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-4 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
          >
            <FileUp className="w-4 h-4" strokeWidth={1.6} />
            匯入旅程檔 (.json)
          </button>

          <input
            ref={fileInputRef}
            id="input-import-json"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </footer>
    </div>
  );
};
