import { ArrowRight, BookOpen } from 'lucide-react';
import React from 'react';
import type { Trip } from '../types/stepnote';
import { formatTripDateRange } from '../utils/time';

interface LandingViewProps {
  trips: Trip[];
  onStartApp: () => void;
  onOpenWelcome: () => void;
  onOpenRecentTrip: (tripId: string) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  trips,
  onStartApp,
  onOpenWelcome,
  onOpenRecentTrip,
}) => {
  const recentTrip = trips[0] || null;

  return (
    <div className="min-h-dvh w-full bg-[#FAF9F6] text-[#1A1A1A] flex flex-col">
      {/* 頂部導覽列 */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E2E2DF]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo-mark.png"
              alt="步旅 StepNote Logo"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="font-serif-jp text-[18px] font-bold tracking-wide text-[#1A1A1A]">
                步旅 StepNote
              </span>
              <span className="hidden sm:inline-block text-[12px] text-[#666666] border-l border-[#E2E2DF] pl-2.5">
                隨身旅遊手帳
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2 sm:gap-5">
            <a
              href="#features"
              className="hidden md:inline-block text-[13px] text-[#666666] hover:text-[#1A1A1A] transition-colors"
            >
              核心設計
            </a>
            <a
              href="#offline-promise"
              className="hidden md:inline-block text-[13px] text-[#666666] hover:text-[#1A1A1A] transition-colors"
            >
              離線承諾
            </a>
            <button
              type="button"
              id="btn-nav-welcome"
              onClick={onOpenWelcome}
              className="px-3 py-1.5 text-[12px] sm:text-[13px] text-[#1A1A1A] border border-[#E2E2DF] bg-white hover:border-[#1A1A1A] transition-colors cursor-pointer"
            >
              歡迎扉頁
            </button>
            <button
              type="button"
              id="btn-nav-enter-app"
              onClick={onStartApp}
              className="px-3.5 py-1.5 bg-[#1A1A1A] text-white text-[12px] sm:text-[13px] font-medium hover:bg-[#333333] transition-colors cursor-pointer"
            >
              進入書架
            </button>
          </nav>
        </div>
      </header>

      {/* 主視覺雜誌跨頁區 (Hero Spread) */}
      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-10 pb-14 md:pt-16 md:pb-20">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
            {/* 左欄：品牌宣言與行動入口 */}
            <div className="md:col-span-7 space-y-6">
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#666666] num-tabular">
                POCKET TRAVEL JOURNAL · FOR 2–4 COMPANIONS
              </p>

              <h1 className="font-serif-jp text-[30px] sm:text-[40px] md:text-[44px] font-bold text-[#1A1A1A] leading-[1.32] tracking-wide">
                把旅途的步履與留白，
                <br />
                收進一冊隨身手帳。
              </h1>

              <p className="text-[15px] sm:text-[16px] text-[#666666] leading-[1.85] max-w-xl">
                專為 2～4 人自由行打造的日系黑白極簡旅遊手帳。不塞滿趕場的行程，為每一段散步預留交通緩衝與雨天備案；旅途結束時，再用最少筆數結算彼此的旅費。
              </p>

              {/* 主次行動按鈕組 */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  id="btn-hero-start"
                  onClick={onStartApp}
                  className="py-3.5 px-7 bg-[#1A1A1A] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#333333] transition-colors cursor-pointer"
                >
                  翻開我的手帳
                  <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
                </button>

                <button
                  type="button"
                  id="btn-hero-welcome"
                  onClick={onOpenWelcome}
                  className="py-3.5 px-6 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" strokeWidth={1.6} />
                  閱讀歡迎導覽
                </button>
              </div>

              {/* 若書架已有手帳，提供一鍵續讀書籤 */}
              {recentTrip && (
                <div className="pt-1">
                  <button
                    type="button"
                    id="btn-hero-recent-trip"
                    onClick={() => onOpenRecentTrip(recentTrip.id)}
                    className="group inline-flex items-center gap-2.5 px-3.5 py-2 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-left transition-colors cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A]" />
                    <span className="text-[12px] text-[#666666]">
                      繼續翻閱最近一冊：
                      <strong className="font-serif-jp font-semibold text-[#1A1A1A] ml-1">
                        《{recentTrip.title}》
                      </strong>
                      <span className="hidden sm:inline text-[#A3A3A3] ml-1.5 num-tabular">
                        ({formatTripDateRange(recentTrip.startDate, recentTrip.daysCount)})
                      </span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#666666] group-hover:text-[#1A1A1A] group-hover:translate-x-0.5 transition-all" />
                  </button>
                </div>
              )}

              {/* 規格摘要細線列 */}
              <div className="pt-4 border-t border-[#E2E2DF] grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <div className="font-serif-jp text-[17px] font-bold text-[#1A1A1A] num-tabular">
                    2–4 人
                  </div>
                  <div className="text-[12px] text-[#666666] mt-0.5">
                    自由行小團最適
                  </div>
                </div>
                <div className="border-l border-[#E2E2DF] pl-4">
                  <div className="font-serif-jp text-[17px] font-bold text-[#1A1A1A] num-tabular">
                    離線可用
                  </div>
                  <div className="text-[12px] text-[#666666] mt-0.5">
                    免登入即寫即存
                  </div>
                </div>
                <div className="border-l border-[#E2E2DF] pl-4">
                  <div className="font-serif-jp text-[17px] font-bold text-[#1A1A1A] num-tabular">
                    跨裝置共編
                  </div>
                  <div className="text-[12px] text-[#666666] mt-0.5">
                    電腦手機與旅伴同步
                  </div>
                </div>
              </div>
            </div>

            {/* 右欄：和紙原畫視覺框 ＋ 手帳時間軸縮影 */}
            <div className="md:col-span-5">
              <div className="bg-white border border-[#E2E2DF] p-4 sm:p-5">
                <div className="border border-[#E2E2DF] overflow-hidden bg-[#FAF9F6]">
                  <img
                    src="/logo-washi.jpg"
                    alt="步旅 StepNote 和紙富士山踏石標誌"
                    className="w-full aspect-square object-cover block"
                  />
                </div>

                <div className="mt-3.5 pt-3 border-t border-[#E2E2DF] flex items-center justify-between text-[11px] text-[#666666] num-tabular">
                  <span className="font-serif-jp">
                    図版 01 — 遠山、踏石與摺角手帳
                  </span>
                  <span>WASHI EDITION</span>
                </div>

                {/* 微型手帳時間軸紙片預覽 */}
                <div className="mt-3.5 p-3.5 bg-[#FAF9F6] border border-[#E2E2DF] space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="num-tabular font-semibold text-[#1A1A1A]">
                      09:30 雷門・淺草寺
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white text-[10px]">
                      ● 必去
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 border border-dashed border-[#A3A3A3] bg-white text-[11px] text-[#666666] flex items-center justify-between num-tabular">
                    <span>步行 12 分 ＋ 緩衝 8 分</span>
                    <span className="text-[#1A1A1A] font-medium">從容銜接</span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#666666]">
                    <span className="num-tabular">
                      11:30 淺草今半 午間壽喜燒
                    </span>
                    <span className="num-tabular text-[#1A1A1A] font-medium">
                      ¥ 16,200
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 核心設計三章節 */}
        <section id="features" className="border-t border-[#E2E2DF] bg-white">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 md:py-20">
            <div className="max-w-2xl mb-10">
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#666666] num-tabular mb-2">
                THREE EDITORIAL PRINCIPLES
              </p>
              <h2 className="font-serif-jp text-[24px] sm:text-[28px] font-bold text-[#1A1A1A]">
                只留下旅途中真正會用到的三件事
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-[#E2E2DF]">
              {/* 章節 01 */}
              <article className="p-6 sm:p-7 border-r border-b border-[#E2E2DF] bg-[#FAF9F6]/50 flex flex-col justify-between">
                <div>
                  <span className="inline-block text-[11px] tracking-widest text-[#A3A3A3] num-tabular mb-3">
                    01 / BUFFER & PACE
                  </span>
                  <h3 className="font-serif-jp text-[19px] font-semibold text-[#1A1A1A] mb-2.5">
                    步間留白與防趕場提醒
                  </h3>
                  <p className="text-[13.5px] text-[#666666] leading-relaxed">
                    兩站之間不只是直線距離。穿插極細虛線「步間留白」記錄地鐵移動與找路緩衝，若時間重疊或過緊，立即以黑底反白標籤提醒調整。
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E2DF]">
                  <div className="px-3 py-2 border border-dashed border-[#A3A3A3] bg-white flex items-center justify-between gap-2 text-[11px] num-tabular">
                    <span className="text-[#666666]">地鐵 20 分 ＋ 緩衝 10 分</span>
                    <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white font-medium">
                      ! 時間過緊
                    </span>
                  </div>
                </div>
              </article>

              {/* 章節 02 */}
              <article className="p-6 sm:p-7 border-r border-b border-[#E2E2DF] bg-[#FAF9F6]/50 flex flex-col justify-between">
                <div>
                  <span className="inline-block text-[11px] tracking-widest text-[#A3A3A3] num-tabular mb-3">
                    02 / RAIN & STAMINA BACKUP
                  </span>
                  <h3 className="font-serif-jp text-[19px] font-semibold text-[#1A1A1A] mb-2.5">
                    雨天與體力備案口袋
                  </h3>
                  <p className="text-[13.5px] text-[#666666] leading-relaxed">
                    午後陣雨或走累了也不必打亂整日排版。預先將室內美術館或器皿街收進備案口袋，旅途中點擊「設為主行程」即可一鍵替換並繼承原時段。
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E2DF]">
                  <div className="px-3 py-2 border border-dashed border-[#A3A3A3] bg-white flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#666666]">○ 合羽橋道具街</span>
                    <span className="px-2 py-0.5 border border-[#1A1A1A] text-[#1A1A1A] font-medium">
                      設為主行程
                    </span>
                  </div>
                </div>
              </article>

              {/* 章節 03 */}
              <article className="p-6 sm:p-7 border-r border-b border-[#E2E2DF] bg-[#FAF9F6]/50 flex flex-col justify-between">
                <div>
                  <span className="inline-block text-[11px] tracking-widest text-[#A3A3A3] num-tabular mb-3">
                    03 / MINIMAL SPLIT LEDGER
                  </span>
                  <h3 className="font-serif-jp text-[19px] font-semibold text-[#1A1A1A] mb-2.5">
                    最小轉帳旅費帳頁
                  </h3>
                  <p className="text-[13.5px] text-[#666666] leading-relaxed">
                    支援當地外幣與結算主幣別雙軌記帳，亦可指定僅由部分旅伴分攤咖啡或伴手禮。自動以 Net Balance 演算法收斂出最少轉帳筆數。
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E2DF]">
                  <div className="px-3 py-2 border border-[#1A1A1A] bg-white flex items-center justify-between gap-2 text-[11px] num-tabular">
                    <span className="font-semibold text-[#1A1A1A]">
                      小陳 ──→ 我 ： NT$ 1,250
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#1A1A1A] text-white">
                      ✓ 已結清
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 離線優先與隨身比例宣言 */}
        <section id="offline-promise" className="border-t border-[#E2E2DF] bg-[#FAF9F6]">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 md:py-16">
            <div className="bg-white border border-[#E2E2DF] p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="max-w-xl space-y-2">
                <p className="text-[11px] tracking-[0.22em] uppercase text-[#666666] num-tabular">
                  OFFLINE-FIRST & PORTABLE
                </p>
                <h2 className="font-serif-jp text-[22px] sm:text-[24px] font-bold text-[#1A1A1A]">
                  像紙本手帳一樣可靠，在地鐵車廂裡也能隨開即看
                </h2>
                <p className="text-[14px] text-[#666666] leading-relaxed">
                  無須註冊帳號、不綁定雲端伺服器。所有行程與帳目皆安全保存在你的瀏覽器本地端，並隨時可匯出成輕巧的 <code className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E2E2DF] text-[12px] num-tabular">.json</code> 旅程檔傳給旅伴同步。
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={onStartApp}
                  className="py-3 px-6 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] transition-colors cursor-pointer text-center"
                >
                  立即進入手帳書架
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 底部版權頁記 (Colophon Footer) */}
      <footer className="border-t border-[#E2E2DF] bg-[#FAF9F6]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#666666]">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-mark.png"
              alt="步旅 StepNote"
              className="w-5 h-5 object-contain"
            />
            <span className="font-serif-jp text-[#1A1A1A] font-semibold">
              步旅 StepNote
            </span>
            <span>· 隨身數位旅遊手帳</span>
          </div>

          <div className="flex items-center gap-4 num-tabular">
            <button
              type="button"
              onClick={onOpenWelcome}
              className="hover:text-[#1A1A1A] underline cursor-pointer"
            >
              歡迎扉頁
            </button>
            <button
              type="button"
              onClick={onStartApp}
              className="hover:text-[#1A1A1A] underline cursor-pointer"
            >
              我的書架（{trips.length} 冊）
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
