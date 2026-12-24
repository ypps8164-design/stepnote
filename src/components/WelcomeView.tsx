import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import React, { useState } from 'react';

interface WelcomeViewProps {
  onBackToHome: () => void;
  onFinishToBookshelf: () => void;
  onFinishAndCreateTrip: () => void;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  onBackToHome,
  onFinishToBookshelf,
  onFinishAndCreateTrip,
}) => {
  const [page, setPage] = useState<1 | 2 | 3>(1);

  return (
    <div className="flex flex-col min-h-dvh bg-[#FAF9F6] text-[#1A1A1A]">
      {/* 扉頁頂部列 */}
      <header className="px-5 pt-5 pb-3.5 border-b border-[#E2E2DF] flex items-center justify-between">
        <button
          type="button"
          id="btn-welcome-back-home"
          onClick={onBackToHome}
          className="inline-flex items-center gap-1 text-[12px] text-[#666666] hover:text-[#1A1A1A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
          品牌首頁
        </button>

        <span className="text-[11px] tracking-[0.2em] text-[#A3A3A3] num-tabular">
          WELCOME · 0{page} / 03
        </span>

        <button
          type="button"
          id="btn-welcome-skip"
          onClick={onFinishToBookshelf}
          className="text-[12px] text-[#666666] hover:text-[#1A1A1A] underline cursor-pointer"
        >
          略過導覽
        </button>
      </header>

      {/* 扉頁主體內容 */}
      <main className="flex-1 px-6 py-7 flex flex-col justify-between">
        {page === 1 && (
          <div className="space-y-6 animate-fade-in">
            {/* 和紙原畫封面框 */}
            <div className="bg-white border border-[#E2E2DF] p-3.5">
              <div className="border border-[#E2E2DF] overflow-hidden bg-[#FAF9F6]">
                <img
                  src="/logo-washi.jpg"
                  alt="步旅 StepNote 歡迎扉頁標誌"
                  className="w-full aspect-square object-cover block"
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#A3A3A3] num-tabular">
                <span>步旅 StepNote · 扉頁</span>
                <span>FOR 2–4 TRAVELERS</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#666666] num-tabular">
                WELCOME TO STEPNOTE
              </p>
              <h1 className="font-serif-jp text-[24px] font-bold text-[#1A1A1A] leading-snug">
                歡迎翻開《步旅 StepNote》
              </h1>
              <p className="text-[14px] text-[#666666] leading-[1.8]">
                這是一冊專屬於 2～4 人自由行的隨身數位旅遊手帳。在出發前與旅途中，用最安靜純粹的黑白紙感，安頓你們的每日步履與旅費分帳。
              </p>
            </div>
          </div>
        )}

        {page === 2 && (
          <div className="space-y-6 animate-fade-in">
            {/* 步間留白與雨天備案示意圖卡 */}
            <div className="bg-white border border-[#E2E2DF] p-4 space-y-2.5">
              <div className="text-[11px] text-[#A3A3A3] tracking-wider num-tabular mb-1">
                DAILY ITINERARY SPECIMEN
              </div>

              {/* 模擬主行程卡 */}
              <div className="p-3 bg-[#FAF9F6] border border-[#E2E2DF] flex items-center justify-between">
                <div>
                  <span className="text-[12px] font-semibold num-tabular mr-2">
                    09:30
                  </span>
                  <span className="text-[13px] font-semibold text-[#1A1A1A]">
                    雷門・淺草寺散步
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[10px]">
                  ● 必去
                </span>
              </div>

              {/* 模擬步間留白 */}
              <div className="px-3 py-2 border border-dashed border-[#A3A3A3] bg-[#FAF9F6] flex items-center justify-between text-[11px] num-tabular">
                <span className="text-[#666666]">地鐵 20 分 ＋ 緩衝 10 分</span>
                <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white">
                  ! 時間過緊
                </span>
              </div>

              {/* 模擬雨天備案 */}
              <div className="p-3 border border-dashed border-[#A3A3A3] bg-white flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-[#666666]">○ 雨天／體力備案</div>
                  <div className="text-[13px] font-semibold text-[#1A1A1A] mt-0.5">
                    合羽橋道具街室內選物
                  </div>
                </div>
                <span className="px-2 py-1 border border-[#1A1A1A] text-[11px] font-medium">
                  設為主行程
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#666666] num-tabular">
                PACE & BACKUP POCKET
              </p>
              <h2 className="font-serif-jp text-[23px] font-bold text-[#1A1A1A] leading-snug">
                為散步留白，為天氣留備案
              </h2>
              <ul className="space-y-2 text-[13.5px] text-[#666666] leading-relaxed">
                <li>
                  · <strong className="text-[#1A1A1A]">防趕場步間留白</strong>：填入移動與緩衝時間，銜接不及時自動反白提醒。
                </li>
                <li>
                  · <strong className="text-[#1A1A1A]">自動順延與接續</strong>：新增下一站預設帶入 +30 分鐘；上下移動卡片自動順延時間。
                </li>
                <li>
                  · <strong className="text-[#1A1A1A]">備案一鍵換位</strong>：下雨或走累時，將備案一鍵替換任一必去行程並繼承原時段。
                </li>
              </ul>
            </div>
          </div>
        )}

        {page === 3 && (
          <div className="space-y-6 animate-fade-in">
            {/* 分帳與 JSON 同步示意圖卡 */}
            <div className="bg-white border border-[#E2E2DF] p-4 space-y-3">
              <div className="flex items-baseline justify-between border-b border-[#E2E2DF] pb-2.5">
                <div>
                  <div className="text-[11px] text-[#666666]">整趟旅程總花費</div>
                  <div className="text-[20px] font-bold text-[#1A1A1A] num-tabular">
                    NT$ 6,962
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-[#FAF9F6] border border-[#E2E2DF] text-[11px] num-tabular">
                  1 JPY = 0.21 TWD
                </span>
              </div>

              <div className="space-y-1.5 text-[12px] num-tabular">
                <div className="text-[11px] text-[#666666]">最少轉帳結算清單：</div>
                <div className="p-2.5 border border-[#1A1A1A] bg-white flex items-center justify-between">
                  <span className="font-semibold">小陳 ──→ 我 ： NT$ 1,943</span>
                  <span className="px-2 py-0.5 border border-[#1A1A1A] text-[11px]">
                    標記結清
                  </span>
                </div>
                <div className="p-2.5 border border-[#E2E2DF] bg-[#FAF9F6] text-[#A3A3A3] flex items-center justify-between">
                  <span className="line-through">阿華 ──→ 我 ： NT$ 1,964</span>
                  <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[11px]">
                    ✓ 已結清
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#666666] num-tabular">
                MINIMAL SPLIT & OFFLINE JSON
              </p>
              <h2 className="font-serif-jp text-[23px] font-bold text-[#1A1A1A] leading-snug">
                算帳不傷感情，離線隨開即看
              </h2>
              <p className="text-[13.5px] text-[#666666] leading-[1.8]">
                無論是外幣餐費、主幣別機票，或是「只有 2 人喝咖啡」的指定分攤，皆自動收斂為最少轉帳次數。書架內已為你預載一本《2026 東京五日散步》範例手帳，現在就翻開體驗吧！
              </p>
            </div>
          </div>
        )}

        {/* 底部頁碼進度與導覽按鈕 */}
        <div className="pt-8 mt-4">
          {/* 3 頁極簡線條指示器 */}
          <div className="flex items-center gap-2 mb-4">
            {[1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`切換至歡迎導覽第 ${idx} 頁`}
                onClick={() => setPage(idx as 1 | 2 | 3)}
                className={`h-1 flex-1 transition-colors cursor-pointer ${
                  page === idx ? 'bg-[#1A1A1A]' : 'bg-[#E2E2DF]'
                }`}
              />
            ))}
          </div>

          {page < 3 ? (
            <div className="flex items-center gap-2.5">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage((p) => (p === 3 ? 2 : 1))}
                  className="py-3 px-5 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[14px] font-medium hover:bg-[#FAF9F6] cursor-pointer"
                >
                  上一頁
                </button>
              )}
              <button
                type="button"
                id="btn-welcome-next"
                onClick={() => setPage((p) => (p === 1 ? 2 : 3))}
                className="flex-1 py-3 px-5 bg-[#1A1A1A] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#333333] cursor-pointer"
              >
                下一頁
                <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                id="btn-welcome-finish"
                onClick={onFinishToBookshelf}
                className="w-full py-3 px-5 bg-[#1A1A1A] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#333333] cursor-pointer"
              >
                進入我的手帳書架
                <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPage(2)}
                  className="py-2.5 px-4 bg-white border border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A] hover:text-[#1A1A1A] text-[13px] cursor-pointer"
                >
                  上一頁
                </button>
                <button
                  type="button"
                  id="btn-welcome-create-now"
                  onClick={onFinishAndCreateTrip}
                  className="flex-1 py-2.5 px-4 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                  直接新建第一本手帳
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
