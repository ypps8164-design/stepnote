import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  RefreshCw,
  Share2,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import type { Trip } from '../types/stepnote';

export interface LiveNewsArticle {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt?: string;
  tag?: string;
}

export interface CityWeatherInfo {
  id: string;
  name: string;
  tempC: number;
  condition: string;
}

interface FeedSnapshot {
  updatedAt: string;
  jpyToTwd: number | null;
  weather: CityWeatherInfo[];
  news: LiveNewsArticle[];
  isLiveApi: boolean;
}

interface PolicyDigestItem {
  id: string;
  badge: string;
  title: string;
  summary: string;
  reminderText: string;
  shareText: string;
  detailUrl: string;
}

const FEED_CACHE_KEY = 'stepnote_jp_feed_cache_v1';

const CURATED_FALLBACK_NEWS: LiveNewsArticle[] = [
  {
    id: 'curated_tax_2026',
    tag: '退稅新制',
    title: '日本退稅改採「先付後退」上路：門市先付含稅價、取消消耗品密封袋與 50 萬上限',
    source: 'TVBS 食尚玩家・日本新制整理',
    url: 'https://supertaste.tvbs.com.tw/pack/362310',
    publishedAt: '2026-11-05T08:00:00.000Z',
  },
  {
    id: 'curated_vjw_2026',
    tag: '入境通關',
    title: 'Visit Japan Web 最新填寫指南：入境審查與海關申報整合 QR Code 快速通關教學',
    source: '樂吃購！日本',
    url: 'https://www.letsgojp.com/archives/535150/',
    publishedAt: '2026-11-06T08:00:00.000Z',
  },
  {
    id: 'curated_kyoto_tax',
    tag: '住宿預算',
    title: '2026 日本各城市住宿稅整理：京都分級調升最高每晚 1 萬日圓、入住現場繳納須知',
    source: 'Trip.com 日本旅遊指南',
    url: 'https://tw.trip.com/guide/info/%E6%97%A5%E6%9C%AC%E4%BD%8F%E5%AE%BF%E7%A8%85.html',
    publishedAt: '2026-11-27T08:00:00.000Z',
  },
  {
    id: 'curated_jesta_battery',
    tag: '搭機與法規',
    title: '赴日搭機行動電源隨身攜帶規範，與日本線上入境審查 JESTA（預計 2028 上路）進度',
    source: 'KKday 旅遊情報',
    url: 'https://www.kkday.com/zh-tw/blog/116743/asia-japan-covid19-entry-restrictions',
    publishedAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'curated_vjw_notice',
    tag: '官方公告',
    title: '日本數位廳 Visit Japan Web 官方公告與退稅手續登錄說明（繁體中文）',
    source: '日本數位廳 Digital Agency',
    url: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
    publishedAt: '2026-12-21T08:00:00.000Z',
  },
];

const POLICY_DIGEST_LIST: PolicyDigestItem[] = [
  {
    id: 'policy_taxfree',
    badge: '2026/11 新制實施中',
    title: '購物退稅改為「先付含稅價、機場離境退稅」',
    summary:
      '門市結帳先付含稅金額，出境時於機場確認後退還消費稅；好處是不再封死消耗品透明袋、取消單店 50 萬日圓上限，可放入託運行李（建議提早抵達機場辦理）。',
    reminderText: '回程提早抵達成田／羽田／關西機場辦理「先付後退」退稅手續',
    shareText:
      '【日本退稅新制提醒】現在去日本買免稅是「門市先付含稅價、出境在機場統一退稅」，消耗品不用封袋也不用怕超過50萬日圓，記得回程機場要多留一點時間喔！',
    detailUrl: 'https://www.japan.travel/tw/plan/japans-tax-exemption/',
  },
  {
    id: 'policy_vjw',
    badge: '入境必備',
    title: 'Visit Japan Web 整合入境與海關 QR Code',
    summary:
      '台灣護照短期觀光享 90 天免簽。出發前先於官網填妥航班與飯店地址，截圖或開啟單一 QR Code 即可自助通關（JESTA 電子授權預計 2028 年才實施，目前免申請）。',
    reminderText: '出發前完成 Visit Japan Web 入境與海關申報 QR Code',
    shareText:
      '【日本入境提醒】出發前別忘了先填好 Visit Japan Web 產生入境＋海關 QR Code：https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
    detailUrl: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
  },
  {
    id: 'policy_hotel_tax',
    badge: '旅費預算',
    title: '京都、東京、大阪、北海道「住宿稅」現場收取',
    summary:
      '京都已於 2026 年調升分級住宿稅（一般商旅每晚約 ¥200～¥1,000，頂級旅宿最高 ¥10,000）；多數訂房網房價不含住宿稅，Check-in 時需於櫃檯另外支付。',
    reminderText: '準備日圓現鈔或卡片於飯店 Check-in 現場支付日本住宿稅',
    shareText:
      '【日本住宿稅提醒】京都與日本多個城市入住飯店時會在櫃檯另外收「宿泊稅」（依房價每晚約 ¥200～¥1,000 不等），記得預留一點零錢或刷卡額度！',
    detailUrl: 'https://tw.trip.com/guide/info/%E6%97%A5%E6%9C%AC%E4%BD%8F%E5%AE%BF%E7%A8%85.html',
  },
  {
    id: 'policy_transit_luggage',
    badge: '交通與搭機',
    title: '搭機行動電源隨身規範 ＆ 新幹線特大行李席',
    summary:
      '搭機行動電源嚴禁託運，航程中請勿放置於頭頂行李櫃或充電；搭乘東海道・山陽・九州新幹線若行李三邊總和逾 160 公分，須事先預訂「特大行李放置處附帶席」。',
    reminderText: '確認行動電源隨身攜帶不放頭頂櫃；大行李搭乘新幹線先預約特大行李席',
    shareText:
      '【日本交通提醒】飛日本行動電源要隨身放在看得到的地方（不能放頭頂行李櫃充電）；如果有帶 28–29 吋大行李箱搭東海道/山陽新幹線，要先訂特大行李附帶席！',
    detailUrl: 'https://global.jr-central.co.jp/zh-TW/info/oversized-baggage/',
  },
];

const OFFICIAL_LINKS = [
  {
    id: 'off_vjw',
    title: 'Visit Japan Web 官方登錄（繁中）',
    desc: '日本數位廳官方入境審查、海關申報與免稅 QR Code 服務',
    url: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
  },
  {
    id: 'off_jnto',
    title: 'JNTO 日本政府觀光局（台灣官網）',
    desc: '最新季節祭典、地區交通攻略、退稅指南與緊急旅遊協助',
    url: 'https://www.japan.travel/tw/tw/',
  },
  {
    id: 'off_jma',
    title: '日本氣象廳 JMA 天氣與防災速報',
    desc: '即時查詢東京、關西、北海道一週天氣、降雪與颱風地震資訊',
    url: 'https://www.jma.go.jp/bosai/',
  },
  {
    id: 'off_jorudan',
    title: '乘換案內 Jorudan 鐵道地鐵查詢',
    desc: '查詢 JR、新幹線、私鐵與地鐵轉乘時刻表、票價與月台號碼',
    url: 'https://world.jorudan.co.jp/mln/zh-tw/',
  },
];

function jmaWeatherToLabel(jpText: string): string {
  if (jpText.includes('雪')) return '降雪';
  if (jpText.includes('雷')) return '雷雨';
  if (jpText.includes('雨') && jpText.includes('晴')) return '晴偶雨';
  if (jpText.includes('雨')) return '有雨';
  if (jpText.includes('晴') && (jpText.includes('くもり') || jpText.includes('曇'))) return '晴多雲';
  if (jpText.includes('晴')) return '晴朗';
  if (jpText.includes('くもり') || jpText.includes('曇')) return '多雲';
  return '多雲';
}

function formatShortDate(iso?: string): string {
  if (!iso) return '最新';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '最新';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

function loadCachedFeed(): FeedSnapshot | null {
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FeedSnapshot;
  } catch {
    return null;
  }
}

async function fetchJapanFeedSnapshot(): Promise<{
  jpyToTwd: number | null;
  weather: CityWeatherInfo[];
  news: LiveNewsArticle[] | null;
  isLiveApi: boolean;
}> {
  // 1. 優先向同網域 Vercel Serverless API 取得即時日本旅遊新聞 ＋ 匯率 ＋ 日本氣象廳四大城市天氣
  try {
    const apiRes = await fetch('/api/japan-travel-feed', {
      headers: { Accept: 'application/json' },
    });
    const contentType = apiRes.headers.get('content-type') || '';

    if (apiRes.ok && contentType.includes('application/json')) {
      const data = (await apiRes.json()) as {
        jpyToTwd?: number | null;
        weather?: CityWeatherInfo[];
        news?: LiveNewsArticle[];
      };
      const hasLiveNews = Array.isArray(data.news) && data.news.length > 0;
      return {
        jpyToTwd: typeof data.jpyToTwd === 'number' ? data.jpyToTwd : null,
        weather: Array.isArray(data.weather) ? data.weather : [],
        news: hasLiveNews ? data.news! : null,
        isLiveApi: Boolean(hasLiveNews || data.jpyToTwd || (data.weather && data.weather.length > 0)),
      };
    }
  } catch {
    // fall through to public CORS endpoints
  }

  // 2. 本地開發環境備援：直接抓取公開無 CORS 限制的日圓匯率與日本氣象廳 (JMA) 天氣預報
  const jmaCities = [
    { id: 'tokyo', name: '東京', jmaCode: '130000' },
    { id: 'kyoto', name: '京都', jmaCode: '260000' },
    { id: 'osaka', name: '大阪', jmaCode: '270000' },
    { id: 'sapporo', name: '札幌', jmaCode: '016000' },
  ];

  const [rateRes, ...weatherSettled] = await Promise.allSettled([
    fetch('https://open.er-api.com/v6/latest/JPY').then((r) => (r.ok ? r.json() : null)),
    ...jmaCities.map((city) =>
      fetch(`https://www.jma.go.jp/bosai/forecast/data/forecast/${city.jmaCode}.json`).then(
        async (r) => {
          if (!r.ok) return null;
          const d = await r.json();
          const jpWeather = String(d?.[0]?.timeSeries?.[0]?.areas?.[0]?.weathers?.[0] || '');
          const shortTemps = ((d?.[0]?.timeSeries?.[2]?.areas?.[0]?.temps as string[]) || [])
            .map((v) => Number.parseInt(v, 10))
            .filter((n) => !Number.isNaN(n));
          const weekMax = ((d?.[1]?.timeSeries?.[1]?.areas?.[0]?.tempsMax as string[]) || [])
            .map((v) => Number.parseInt(v, 10))
            .filter((n) => !Number.isNaN(n));
          const tempC = shortTemps[shortTemps.length - 1] ?? weekMax[0] ?? null;
          if (tempC === null) return null;
          return {
            id: city.id,
            name: city.name,
            tempC,
            condition: jmaWeatherToLabel(jpWeather),
          } satisfies CityWeatherInfo;
        }
      )
    ),
  ]);

  let jpyToTwd: number | null = null;
  if (
    rateRes.status === 'fulfilled' &&
    rateRes.value?.rates &&
    typeof rateRes.value.rates.TWD === 'number'
  ) {
    jpyToTwd = Number(rateRes.value.rates.TWD.toFixed(4));
  }

  const weather = weatherSettled
    .map((s) => (s.status === 'fulfilled' ? s.value : null))
    .filter((x): x is CityWeatherInfo => x !== null);

  return {
    jpyToTwd,
    weather,
    news: null,
    isLiveApi: Boolean(jpyToTwd || weather.length > 0),
  };
}

interface JapanTravelFeedCardProps {
  recentTrip: Trip | null;
  onAddReminderToTrip?: (reminderText: string) => void;
  onApplyLiveRateToTrip?: (rate: number) => void;
}

type FeedTab = 'news' | 'policy' | 'official';

export const JapanTravelFeedCard: React.FC<JapanTravelFeedCardProps> = ({
  recentTrip,
  onAddReminderToTrip,
  onApplyLiveRateToTrip,
}) => {
  const [activeTab, setActiveTab] = useState<FeedTab>('news');
  const [feed, setFeed] = useState<FeedSnapshot>(() => {
    return (
      loadCachedFeed() || {
        updatedAt: '',
        jpyToTwd: null,
        weather: [],
        news: CURATED_FALLBACK_NEWS,
        isLiveApi: false,
      }
    );
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addedReminderIds, setAddedReminderIds] = useState<Record<string, boolean>>({});
  const [appliedRateDone, setAppliedRateDone] = useState(false);

  const applyFetchedResult = useCallback(
    (res: {
      jpyToTwd: number | null;
      weather: CityWeatherInfo[];
      news: LiveNewsArticle[] | null;
      isLiveApi: boolean;
    }) => {
      setFeed((prev) => {
        const next: FeedSnapshot = {
          updatedAt: new Date().toISOString(),
          jpyToTwd: res.jpyToTwd ?? prev.jpyToTwd,
          weather: res.weather.length > 0 ? res.weather : prev.weather,
          news: res.news && res.news.length > 0 ? res.news : prev.news.length > 0 ? prev.news : CURATED_FALLBACK_NEWS,
          isLiveApi: res.isLiveApi || prev.isLiveApi,
        };
        try {
          localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    fetchJapanFeedSnapshot()
      .then((res) => {
        if (mounted) applyFetchedResult(res);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [applyFetchedResult]);

  const handleManualRefresh = () => {
    setLoading(true);
    fetchJapanFeedSnapshot()
      .then((res) => applyFetchedResult(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const handleShareItem = async (id: string, title: string, text: string, url?: string) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // 使用者取消原生分享或環境不支援時退回剪貼簿複製
      }
    }

    const shareContent = url ? `${text}\n${url}` : text;
    try {
      await navigator.clipboard?.writeText(shareContent);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      // ignore
    }
  };

  const canApplyJpyRate =
    Boolean(feed.jpyToTwd && recentTrip && recentTrip.currency === 'JPY' && recentTrip.baseCurrency === 'TWD');

  return (
    <div
      id="japan-travel-info-hub"
      className="rounded-2xl bg-white border border-[#D6D5D0] p-4 sm:p-5 space-y-4"
    >
      {/* 頂部標題列：和紙小印記 ＋ 日本最新旅訊情報站 ＋ 重新整理 */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E2DF]">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo-mark.png"
            alt="步旅日本旅訊"
            className="w-10 h-10 rounded-xl object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A] shrink-0" />
              <span className="text-[11px] font-medium tracking-wider text-[#666666] num-tabular truncate">
                {feed.isLiveApi ? 'JAPAN LIVE · 即時連線' : 'JAPAN BRIEF · 最新情報'}
              </span>
            </div>
            <h2 className="font-serif-jp text-[17px] sm:text-[18px] font-bold text-[#1A1A1A]">
              日本最新旅遊情報
            </h2>
          </div>
        </div>

        <button
          type="button"
          id="btn-refresh-japan-feed"
          onClick={handleManualRefresh}
          disabled={loading}
          title="重新整理最新日本旅訊與匯率"
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.7} />
          <span className="hidden min-[380px]:inline">更新</span>
        </button>
      </div>

      {/* 即時日圓匯率 ＋ 日本四大城市氣溫速覽列 */}
      <div className="rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[12.5px] text-[#666666] num-tabular">
            日圓參考匯率：
            <strong className="text-[#1A1A1A] font-bold ml-1">
              1 JPY ≈ {feed.jpyToTwd ? feed.jpyToTwd.toFixed(4) : '0.2100'} TWD
            </strong>
          </div>

          {canApplyJpyRate && feed.jpyToTwd && onApplyLiveRateToTrip && (
            <button
              type="button"
              id="btn-apply-live-rate"
              onClick={() => {
                onApplyLiveRateToTrip(Number(feed.jpyToTwd!.toFixed(4)));
                setAppliedRateDone(true);
                window.setTimeout(() => setAppliedRateDone(false), 2500);
              }}
              className="px-2.5 py-0.5 rounded-md bg-white border border-[#1A1A1A] text-[11px] font-semibold text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white transition-colors cursor-pointer"
            >
              {appliedRateDone ? '✓ 已套用至手帳' : '套用匯率至手帳'}
            </button>
          )}
        </div>

        {feed.weather.length > 0 && (
          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#E2E2DF] text-center num-tabular">
            {feed.weather.map((w) => (
              <div key={w.id} className="py-1 px-1 rounded-md bg-white border border-[#E2E2DF]">
                <div className="text-[11px] font-semibold text-[#1A1A1A]">{w.name}</div>
                <div className="text-[12px] font-bold text-[#1A1A1A] mt-0.5">{w.tempC}°C</div>
                <div className="text-[10px] text-[#666666] truncate">{w.condition}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 三分頁切換：[ 最新旅訊 | 2026–27 新制 | 官方實用入口 ] */}
      <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-[#1A1A1A] bg-white text-[12.5px]">
        <button
          type="button"
          id="tab-jp-news"
          onClick={() => setActiveTab('news')}
          className={`py-2 text-center border-r border-[#1A1A1A] transition-colors cursor-pointer ${
            activeTab === 'news'
              ? 'bg-[#1A1A1A] text-white font-semibold'
              : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
          }`}
        >
          最新旅訊
        </button>
        <button
          type="button"
          id="tab-jp-policy"
          onClick={() => setActiveTab('policy')}
          className={`py-2 text-center border-r border-[#1A1A1A] transition-colors cursor-pointer ${
            activeTab === 'policy'
              ? 'bg-[#1A1A1A] text-white font-semibold'
              : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
          }`}
        >
          赴日新制必讀
        </button>
        <button
          type="button"
          id="tab-jp-official"
          onClick={() => setActiveTab('official')}
          className={`py-2 text-center transition-colors cursor-pointer ${
            activeTab === 'official'
              ? 'bg-[#1A1A1A] text-white font-semibold'
              : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
          }`}
        >
          官方入口
        </button>
      </div>

      {/* 分頁 1：最新日本旅遊新聞動態（可點擊閱讀全文、可一鍵分享給旅伴） */}
      {activeTab === 'news' && (
        <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-0.5">
          {feed.news.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] transition-colors space-y-2"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block group"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#666666] mb-1 num-tabular">
                    <span className="font-medium text-[#1A1A1A] truncate">
                      {item.tag ? `【${item.tag}】` : ''}
                      {item.source}
                    </span>
                    <span className="shrink-0">{formatShortDate(item.publishedAt)}</span>
                  </div>
                  <h3 className="text-[13.5px] font-semibold text-[#1A1A1A] leading-snug group-hover:underline">
                    {item.title}
                  </h3>
                </a>

                <div className="pt-1.5 border-t border-[#E2E2DF] flex items-center justify-between gap-2">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[#666666] hover:text-[#1A1A1A]"
                  >
                    閱讀原文報導
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      void handleShareItem(
                        item.id,
                        item.title,
                        `【日本旅訊分享】${item.title}`,
                        item.url
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11.5px] font-medium text-[#1A1A1A] cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3" />
                        已複製分享連結
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3 h-3" strokeWidth={1.7} />
                        分享給旅伴
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 分頁 2：2026–27 赴日必讀新制（可一鍵加入手帳提醒、可一鍵分享摘要給旅伴） */}
      {activeTab === 'policy' && (
        <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-0.5">
          {POLICY_DIGEST_LIST.map((item) => {
            const isAdded = Boolean(addedReminderIds[item.id]);
            const isCopied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#1A1A1A] text-white text-[10.5px] font-medium num-tabular">
                    {item.badge}
                  </span>
                  <a
                    href={item.detailUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[11px] text-[#666666] hover:text-[#1A1A1A]"
                  >
                    詳細說明
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>

                <h3 className="text-[14px] font-bold text-[#1A1A1A] leading-snug">
                  {item.title}
                </h3>
                <p className="text-[12.5px] text-[#666666] leading-relaxed">
                  {item.summary}
                </p>

                <div className="pt-2 border-t border-[#E2E2DF] flex items-center justify-between gap-2 flex-wrap">
                  {recentTrip && onAddReminderToTrip ? (
                    <button
                      type="button"
                      id={`btn-add-policy-rem-${item.id}`}
                      onClick={() => {
                        onAddReminderToTrip(item.reminderText);
                        setAddedReminderIds((prev) => ({ ...prev, [item.id]: true }));
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                          : 'bg-white border-[#1A1A1A] text-[#1A1A1A] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3 h-3" />
                          已加入手帳提醒
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.7} />
                          加入《{recentTrip.title.slice(0, 8)}》提醒
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#A3A3A3]">
                      建立手帳後可一鍵加入提醒
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void handleShareItem(item.id, item.title, item.shareText, item.detailUrl)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11.5px] font-medium text-[#1A1A1A] cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3" />
                        已複製文字
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3 h-3" strokeWidth={1.7} />
                        分享旅伴
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 分頁 3：赴日官方實用入口 */}
      {activeTab === 'official' && (
        <div className="space-y-2">
          {OFFICIAL_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] hover:bg-white transition-colors group"
            >
              <div className="min-w-0">
                <h3 className="text-[13.5px] font-bold text-[#1A1A1A] group-hover:underline">
                  {link.title}
                </h3>
                <p className="text-[12px] text-[#666666] mt-0.5 leading-relaxed">
                  {link.desc}
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#1A1A1A] shrink-0 mt-0.5" strokeWidth={1.8} />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
