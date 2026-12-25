import type { User } from 'firebase/auth';
import {
  BookOpen,
  Cloud,
  Copy,
  MoreHorizontal,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { Trip } from '../types/stepnote';
import { formatTripDateRange } from '../utils/time';

interface BookshelfViewProps {
  trips: Trip[];
  cloudUser: User | null;
  cloudSyncing?: boolean;
  onSelectTrip: (tripId: string) => void;
  onOpenCreateModal: () => void;
  onDuplicateTrip: (tripId: string) => void;
  onRequestDeleteTrip: (trip: Trip) => void;
  onImportFileContent: (jsonText: string) => void;
  onGoHome: () => void;
  onOpenCloudSync: (focusTripId?: string) => void;
}

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  trips,
  cloudUser,
  cloudSyncing = false,
  onSelectTrip,
  onOpenCreateModal,
  onDuplicateTrip,
  onRequestDeleteTrip,
  onImportFileContent,
  onGoHome,
  onOpenCloudSync,
}) => {
  const [openMenuTripId, setOpenMenuTripId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      {/* 頂部品牌標題區（依預覽圖設計：大圓角黑印記 ＋ 步旅 StepNote ＋ 隨身旅遊手帳） */}
      <header className="px-6 pt-8 pb-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            id="btn-bookshelf-home"
            onClick={onGoHome}
            title="返回步旅品牌介紹首頁"
            className="flex items-center gap-3.5 text-left group cursor-pointer"
          >
            <img
              src="/logo-mark.png"
              alt="步旅 StepNote Logo"
              className="w-14 h-14 rounded-2xl object-contain shrink-0 group-hover:opacity-90 transition-opacity"
            />
            <div>
              <h1 className="text-[24px] font-bold text-[#1A1A1A] tracking-tight leading-tight">
                步旅 StepNote
              </h1>
              <p className="text-[14px] text-[#757570] mt-0.5">
                隨身旅遊手帳
              </p>
            </div>
          </button>
        </div>

        <div className="mt-5 border-b border-[#E2E2DF]" />
      </header>

      {/* 我的手帳卡片列表 */}
      <main className="flex-1 px-6 pb-44">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2 className="text-[16px] font-bold text-[#1A1A1A]">
            我的手帳
          </h2>

          <button
            type="button"
            id="btn-open-cloud-sync"
            onClick={() => onOpenCloudSync()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
              cloudUser
                ? 'bg-[#1A1A1A] text-white hover:bg-[#333333]'
                : 'bg-white border border-[#D6D5D0] text-[#1A1A1A] hover:border-[#1A1A1A]'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" strokeWidth={1.8} />
            {cloudUser
              ? cloudSyncing
                ? '同步中...'
                : '雲端已同步 · 共編'
              : '電腦／手機同步'}
          </button>
        </div>

        {trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#A3A3A3] bg-white/70 px-6 py-14 text-center mt-2">
            <BookOpen className="w-7 h-7 text-[#A3A3A3] mx-auto mb-3" strokeWidth={1.4} />
            <p className="text-[16px] font-semibold text-[#1A1A1A] mb-1.5">
              書架上尚無旅程手帳
            </p>
            <p className="text-[13.5px] text-[#666666] leading-relaxed">
              點擊下方「＋ 新建手帳」展開下一趟自由行規劃，或開啟雲端同步載入另一台裝置的手帳。
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {trips.map((trip) => {
              const isMenuOpen = openMenuTripId === trip.id;
              const currencyBadge =
                trip.currency === trip.baseCurrency
                  ? trip.currency
                  : `${trip.currency} / ${trip.baseCurrency}`;
              const isSharedCoEdit =
                (trip.memberUids?.length ?? 0) > 1 || Boolean(trip.inviteCode);
              const isJoinedCompanion =
                Boolean(cloudUser && trip.ownerId && trip.ownerId !== cloudUser.uid);

              return (
                <article
                  key={trip.id}
                  id={`trip-card-${trip.id}`}
                  onClick={() => onSelectTrip(trip.id)}
                  className="relative rounded-2xl bg-white border border-[#D4D3CE] hover:border-[#1A1A1A] transition-colors p-5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[20px] font-bold text-[#1A1A1A] leading-snug break-words">
                      {trip.title}
                    </h3>

                    {/* 右上角 ··· 選單 */}
                    <div className="relative shrink-0 -mr-1 -mt-1">
                      <button
                        type="button"
                        id={`trip-menu-btn-${trip.id}`}
                        aria-label={`${trip.title} 更多操作`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuTripId(isMenuOpen ? null : trip.id);
                        }}
                        className="p-1.5 rounded-lg text-[#666666] hover:text-[#1A1A1A] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                      >
                        <MoreHorizontal className="w-5 h-5" strokeWidth={1.8} />
                      </button>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 z-30 w-40 rounded-xl bg-white border border-[#1A1A1A] py-1.5 animate-fade-in"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuTripId(null);
                              onOpenCloudSync(trip.id);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                            旅伴共編邀請碼
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuTripId(null);
                              onDuplicateTrip(trip.id);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                            複製旅程
                          </button>

                          <div className="my-1 border-t border-[#E2E2DF]" />

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuTripId(null);
                              onRequestDeleteTrip(trip);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                            {isJoinedCompanion ? '退出共編手帳' : '刪除旅程'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 日期區間與總天數 */}
                  <p className="text-[14px] text-[#666666] mt-1.5 num-tabular">
                    {formatTripDateRange(trip.startDate, trip.daysCount)}
                  </p>

                  {/* 膠囊資訊標籤列（人數 ＋ 幣別 ＋ 共編狀態） */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-[#F2F1EC] text-[13px] font-semibold text-[#1A1A1A] num-tabular">
                      {trip.members.length} 人同行
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#F2F1EC] text-[13px] font-semibold text-[#1A1A1A] num-tabular">
                      {currencyBadge}
                    </span>
                    {isSharedCoEdit && (
                      <span className="px-2.5 py-1 rounded-md border border-[#1A1A1A] bg-white text-[12px] font-medium text-[#1A1A1A] num-tabular">
                        共編 {trip.memberUids?.length || 1} 人
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* 底部直覺雙大按鈕操作區（完全對齊預覽圖比例與圓角） */}
      <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-[#FAF9F6]/95 backdrop-blur-xs px-6 pt-3 pb-[calc(18px+env(safe-area-inset-bottom))] z-20">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            id="btn-create-trip"
            onClick={onOpenCreateModal}
            className="w-full py-3.5 px-4 rounded-xl bg-[#1A1A1A] text-white text-[16px] font-semibold flex items-center justify-center gap-2 hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
          >
            <Plus className="w-5 h-5" strokeWidth={2.2} />
            新建手帳
          </button>

          <button
            type="button"
            id="btn-import-json"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 px-4 rounded-xl bg-white border-[1.5px] border-[#1A1A1A] text-[#1A1A1A] text-[16px] font-semibold flex items-center justify-center gap-2 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
          >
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
