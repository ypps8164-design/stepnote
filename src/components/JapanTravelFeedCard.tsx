import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Trip } from '../types/stepnote';
import {
  DEFAULT_PINNED_DESTINATION_IDS,
  JAPAN_DESTINATIONS,
  JAPAN_REGION_GROUPS,
  fetchDestinationWeeklyForecast,
  getDestinationById,
  matchDestinationFromText,
  parseJmaWeeklyForecast,
  type DailyForecastItem,
  type JapanDestination,
  type JapanRegionGroup,
  type WeatherIconKind,
} from '../utils/japanWeather';

export interface LiveNewsArticle {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt?: string;
  tag?: string;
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

const FEED_CACHE_KEY = 'stepnote_jp_feed_cache_v2';
const WEATHER_LOC_PREF_KEY = 'stepnote_jp_weather_prefs_v1';
const WEATHER_FORECAST_CACHE_KEY = 'stepnote_jp_weekly_forecasts_v1';

interface WeatherLocationPrefs {
  activeId: string;
  pinnedIds: string[];
}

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
    desc: '即時查詢日本全國都道府縣一週天氣、降雪與颱風地震資訊',
    url: 'https://www.jma.go.jp/bosai/',
  },
  {
    id: 'off_jorudan',
    title: '乘換案內 Jorudan 鐵道地鐵查詢',
    desc: '查詢 JR、新幹線、私鐵與地鐵轉乘時刻表、票價與月台號碼',
    url: 'https://world.jorudan.co.jp/mln/zh-tw/',
  },
];

function formatShortDate(iso?: string): string {
  if (!iso) return '最新';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '最新';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

function loadLocationPrefs(recentTripTitle?: string): WeatherLocationPrefs {
  try {
    const raw = localStorage.getItem(WEATHER_LOC_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WeatherLocationPrefs>;
      const validPinned = Array.isArray(parsed.pinnedIds)
        ? parsed.pinnedIds.filter((id) => JAPAN_DESTINATIONS.some((d) => d.id === id))
        : [];
      if (validPinned.length > 0) {
        const activeId =
          parsed.activeId && validPinned.includes(parsed.activeId)
            ? parsed.activeId
            : validPinned[0];
        return { activeId, pinnedIds: validPinned };
      }
    }
  } catch {
    // ignore
  }

  // 若使用者尚未自訂過，嘗試自動從最近一本手帳標題辨識日本目的地（例如「京都」、「沖繩」、「福岡」）
  const matched = matchDestinationFromText(recentTripTitle);
  if (matched) {
    const pinned = [
      matched.id,
      ...DEFAULT_PINNED_DESTINATION_IDS.filter((id) => id !== matched.id),
    ].slice(0, 5);
    return { activeId: matched.id, pinnedIds: pinned };
  }

  return {
    activeId: DEFAULT_PINNED_DESTINATION_IDS[0],
    pinnedIds: [...DEFAULT_PINNED_DESTINATION_IDS],
  };
}

function saveLocationPrefs(prefs: WeatherLocationPrefs): void {
  try {
    localStorage.setItem(WEATHER_LOC_PREF_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function loadCachedFeedMeta(): { jpyToTwd: number | null; news: LiveNewsArticle[]; isLive: boolean } {
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        jpyToTwd?: number | null;
        news?: LiveNewsArticle[];
        isLive?: boolean;
      };
      return {
        jpyToTwd: typeof parsed.jpyToTwd === 'number' ? parsed.jpyToTwd : null,
        news: Array.isArray(parsed.news) && parsed.news.length > 0 ? parsed.news : CURATED_FALLBACK_NEWS,
        isLive: Boolean(parsed.isLive),
      };
    }
  } catch {
    // ignore
  }
  return { jpyToTwd: null, news: CURATED_FALLBACK_NEWS, isLive: false };
}

function loadCachedForecastMap(): Record<string, DailyForecastItem[]> {
  try {
    const raw = localStorage.getItem(WEATHER_FORECAST_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, DailyForecastItem[]>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

async function fetchFullFeedAndCityWeather(jmaCode: string): Promise<{
  jpyToTwd: number | null;
  news: LiveNewsArticle[] | null;
  weeklyForecast: DailyForecastItem[];
  isLive: boolean;
}> {
  try {
    const apiRes = await fetch(`/api/japan-travel-feed?jmaCode=${jmaCode}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && ct.includes('application/json')) {
      const data = (await apiRes.json()) as {
        jpyToTwd?: number | null;
        jmaRaw?: unknown;
        news?: LiveNewsArticle[];
      };
      const weeklyForecast = data.jmaRaw ? parseJmaWeeklyForecast(data.jmaRaw) : [];
      const hasLiveNews = Array.isArray(data.news) && data.news.length > 0;
      return {
        jpyToTwd: typeof data.jpyToTwd === 'number' ? data.jpyToTwd : null,
        news: hasLiveNews ? data.news! : null,
        weeklyForecast,
        isLive: Boolean(hasLiveNews || weeklyForecast.length > 0 || data.jpyToTwd),
      };
    }
  } catch {
    // fall through
  }

  const [rateSettled, forecastSettled] = await Promise.allSettled([
    fetch('https://open.er-api.com/v6/latest/JPY').then((r) => (r.ok ? r.json() : null)),
    fetchDestinationWeeklyForecast(jmaCode),
  ]);

  let jpyToTwd: number | null = null;
  if (
    rateSettled.status === 'fulfilled' &&
    rateSettled.value?.rates &&
    typeof rateSettled.value.rates.TWD === 'number'
  ) {
    jpyToTwd = Number(rateSettled.value.rates.TWD.toFixed(4));
  }

  const weeklyForecast =
    forecastSettled.status === 'fulfilled' ? forecastSettled.value : [];

  return {
    jpyToTwd,
    news: null,
    weeklyForecast,
    isLive: Boolean(jpyToTwd || weeklyForecast.length > 0),
  };
}

const MonochromeWeatherIcon: React.FC<{ kind: WeatherIconKind; className?: string }> = ({
  kind,
  className = 'w-4 h-4',
}) => {
  switch (kind) {
    case 'sun':
      return <Sun className={className} strokeWidth={1.8} />;
    case 'cloud-sun':
      return <CloudSun className={className} strokeWidth={1.8} />;
    case 'rain':
      return <CloudRain className={className} strokeWidth={1.8} />;
    case 'snow':
      return <Snowflake className={className} strokeWidth={1.8} />;
    case 'storm':
      return <CloudLightning className={className} strokeWidth={1.8} />;
    default:
      return <Cloud className={className} strokeWidth={1.8} />;
  }
};

interface JapanTravelFeedCardProps {
  recentTrip: Trip | null;
  onAddReminderToTrip?: (reminderText: string) => void;
  onApplyLiveRateToTrip?: (rate: number) => void;
}

type FeedTab = 'weather' | 'news' | 'policy' | 'official';

export const JapanTravelFeedCard: React.FC<JapanTravelFeedCardProps> = ({
  recentTrip,
  onAddReminderToTrip,
  onApplyLiveRateToTrip,
}) => {
  const [activeTab, setActiveTab] = useState<FeedTab>('weather');
  const [locPrefs, setLocPrefs] = useState<WeatherLocationPrefs>(() =>
    loadLocationPrefs(recentTrip?.title)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'全部' | JapanRegionGroup>('全部');

  const [meta, setMeta] = useState(() => loadCachedFeedMeta());
  const [forecastCache, setForecastCache] = useState<Record<string, DailyForecastItem[]>>(() =>
    loadCachedForecastMap()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addedReminderIds, setAddedReminderIds] = useState<Record<string, boolean>>({});
  const [appliedRateDone, setAppliedRateDone] = useState(false);

  const activePlace: JapanDestination = useMemo(
    () => getDestinationById(locPrefs.activeId),
    [locPrefs.activeId]
  );

  const pinnedPlaces: JapanDestination[] = useMemo(
    () => locPrefs.pinnedIds.map((id) => getDestinationById(id)),
    [locPrefs.pinnedIds]
  );

  const activeWeeklyForecast: DailyForecastItem[] = forecastCache[activePlace.jmaCode] || [];

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return JAPAN_DESTINATIONS.filter((dest) => {
      if (regionFilter !== '全部' && dest.region !== regionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        dest.name.toLowerCase().includes(q) ||
        dest.subLabel.toLowerCase().includes(q) ||
        dest.region.toLowerCase().includes(q) ||
        dest.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, regionFilter]);

  const saveForecastForCode = useCallback((jmaCode: string, days: DailyForecastItem[]) => {
    if (days.length === 0) return;
    setForecastCache((prev) => {
      const next = { ...prev, [jmaCode]: days };
      try {
        localStorage.setItem(WEATHER_FORECAST_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // 初次載入：一次抓取匯率、最新旅訊與當前自訂地點的一週 7 日天氣
  useEffect(() => {
    let mounted = true;
    const initialCode = getDestinationById(locPrefs.activeId).jmaCode;

    fetchFullFeedAndCityWeather(initialCode)
      .then((res) => {
        if (!mounted) return;
        if (res.weeklyForecast.length > 0) {
          saveForecastForCode(initialCode, res.weeklyForecast);
        }
        setMeta((prev) => {
          const next = {
            jpyToTwd: res.jpyToTwd ?? prev.jpyToTwd,
            news: res.news && res.news.length > 0 ? res.news : prev.news,
            isLive: res.isLive || prev.isLive,
          };
          try {
            localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCityWeeklyWeather = useCallback(
    (dest: JapanDestination, forceRefresh = false) => {
      if (!forceRefresh && forecastCache[dest.jmaCode]?.length >= 5) {
        return;
      }
      setWeatherLoading(true);
      fetchDestinationWeeklyForecast(dest.jmaCode)
        .then((days) => {
          if (days.length > 0) {
            saveForecastForCode(dest.jmaCode, days);
          }
        })
        .catch(() => {})
        .finally(() => setWeatherLoading(false));
    },
    [forecastCache, saveForecastForCode]
  );

  const handleSelectOrAddDestination = (dest: JapanDestination) => {
    const nextPinned = locPrefs.pinnedIds.includes(dest.id)
      ? locPrefs.pinnedIds
      : [dest.id, ...locPrefs.pinnedIds].slice(0, 6);
    const nextPrefs: WeatherLocationPrefs = {
      activeId: dest.id,
      pinnedIds: nextPinned,
    };
    setLocPrefs(nextPrefs);
    saveLocationPrefs(nextPrefs);
    setPickerOpen(false);
    setSearchQuery('');
    loadCityWeeklyWeather(dest);
  };

  const handleRemovePinnedDestination = (removeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (locPrefs.pinnedIds.length <= 1) return;
    const remaining = locPrefs.pinnedIds.filter((id) => id !== removeId);
    const nextActive = locPrefs.activeId === removeId ? remaining[0] : locPrefs.activeId;
    const nextPrefs: WeatherLocationPrefs = {
      activeId: nextActive,
      pinnedIds: remaining,
    };
    setLocPrefs(nextPrefs);
    saveLocationPrefs(nextPrefs);
    if (nextActive !== locPrefs.activeId) {
      loadCityWeeklyWeather(getDestinationById(nextActive));
    }
  };

  const handleManualRefresh = () => {
    setLoading(true);
    setWeatherLoading(true);
    fetchFullFeedAndCityWeather(activePlace.jmaCode)
      .then((res) => {
        if (res.weeklyForecast.length > 0) {
          saveForecastForCode(activePlace.jmaCode, res.weeklyForecast);
        }
        setMeta((prev) => {
          const next = {
            jpyToTwd: res.jpyToTwd ?? prev.jpyToTwd,
            news: res.news && res.news.length > 0 ? res.news : prev.news,
            isLive: res.isLive || prev.isLive,
          };
          try {
            localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        setLoading(false);
        setWeatherLoading(false);
      });
  };

  const handleShareItem = async (id: string, title: string, text: string, url?: string) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // fallback to clipboard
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

  const handleShareWeeklyWeather = () => {
    if (activeWeeklyForecast.length === 0) return;
    const lines = activeWeeklyForecast.map((d) => {
      const tempText =
        d.tempMin !== null && d.tempMax !== null
          ? `${d.tempMin}°～${d.tempMax}°C`
          : d.tempMax !== null
            ? `最高 ${d.tempMax}°C`
            : '--';
      const popText = d.pop !== null ? `降雨 ${d.pop}%` : '';
      return `${d.shortDate} ${d.weekdayLabel.replace(' 今日', '')}：${d.condition}（${tempText}${popText ? `・${popText}` : ''}）`;
    });
    const text = `【${activePlace.name} 一週天氣預報】\n${lines.join('\n')}\n（資料來源：日本氣象廳 JMA）`;
    void handleShareItem(`weather_${activePlace.id}`, `${activePlace.name} 一週天氣`, text);
  };

  const canApplyJpyRate = Boolean(
    meta.jpyToTwd &&
      recentTrip &&
      recentTrip.currency === 'JPY' &&
      recentTrip.baseCurrency === 'TWD'
  );

  return (
    <div
      id="japan-travel-info-hub"
      className="rounded-2xl bg-white border border-[#D6D5D0] p-4 sm:p-5 space-y-3.5"
    >
      {/* 頂部標題列：和紙印記 ＋ 日本最新旅遊情報 ＋ 更新鈕 */}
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
                {meta.isLive ? 'JAPAN LIVE · 即時連線' : 'JAPAN BRIEF · 最新情報'}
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
          disabled={loading || weatherLoading}
          title="重新整理最新日本天氣、匯率與旅訊"
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading || weatherLoading ? 'animate-spin' : ''}`}
            strokeWidth={1.7}
          />
          <span className="hidden min-[380px]:inline">更新</span>
        </button>
      </div>

      {/* 即時日圓匯率條 */}
      <div className="rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="text-[12.5px] text-[#666666] num-tabular">
          日圓即時匯率：
          <strong className="text-[#1A1A1A] font-bold ml-1">
            1 JPY ≈ {meta.jpyToTwd ? meta.jpyToTwd.toFixed(4) : '0.2100'} TWD
          </strong>
        </div>

        {canApplyJpyRate && meta.jpyToTwd && onApplyLiveRateToTrip && (
          <button
            type="button"
            id="btn-apply-live-rate"
            onClick={() => {
              onApplyLiveRateToTrip(Number(meta.jpyToTwd!.toFixed(4)));
              setAppliedRateDone(true);
              window.setTimeout(() => setAppliedRateDone(false), 2500);
            }}
            className="px-2.5 py-0.5 rounded-md bg-white border border-[#1A1A1A] text-[11px] font-semibold text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white transition-colors cursor-pointer"
          >
            {appliedRateDone ? '✓ 已套用至手帳' : '套用匯率至手帳'}
          </button>
        )}
      </div>

      {/* 四分頁切換（預設展開「一週天氣」，並保留最新旅訊、赴日新制、官方入口） */}
      <div className="grid grid-cols-4 rounded-lg overflow-hidden border border-[#1A1A1A] bg-white text-[12px]">
        <button
          type="button"
          id="tab-jp-weather"
          onClick={() => setActiveTab('weather')}
          className={`py-2 text-center border-r border-[#1A1A1A] transition-colors cursor-pointer ${
            activeTab === 'weather'
              ? 'bg-[#1A1A1A] text-white font-semibold'
              : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
          }`}
        >
          一週天氣
        </button>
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
          赴日新制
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

      {/* 分頁 0：自訂日本目的地 ＋ 一次完整呈現一週 7 日天氣預報 */}
      {activeTab === 'weather' && (
        <div className="space-y-3">
          {/* 目前自訂的常用目的地標籤列 ＋「＋ 自訂地點」按鈕 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#1A1A1A] shrink-0" strokeWidth={1.8} />
                <span className="text-[13.5px] font-bold text-[#1A1A1A] truncate">
                  {activePlace.name}
                </span>
                <span className="text-[11.5px] text-[#666666] truncate">
                  · {activePlace.subLabel}
                </span>
              </div>

              <button
                type="button"
                id="btn-open-location-picker"
                onClick={() => setPickerOpen((o) => !o)}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                  pickerOpen
                    ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                    : 'bg-white border-[#1A1A1A] text-[#1A1A1A] hover:bg-[#FAF9F6]'
                }`}
              >
                {pickerOpen ? (
                  <>
                    <X className="w-3 h-3" />
                    完成選擇
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3" strokeWidth={2} />
                    自訂要去地點
                  </>
                )}
              </button>
            </div>

            {/* 已釘選目的地快速切換列 */}
            <div className="flex flex-wrap items-center gap-1.5">
              {pinnedPlaces.map((place) => {
                const isActive = place.id === activePlace.id;
                return (
                  <div
                    key={place.id}
                    className={`inline-flex items-center rounded-md border text-[12px] transition-colors ${
                      isActive
                        ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-semibold'
                        : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A]'
                    }`}
                  >
                    <button
                      type="button"
                      id={`chip-weather-place-${place.id}`}
                      onClick={() => handleSelectOrAddDestination(place)}
                      className="px-2.5 py-1 cursor-pointer"
                    >
                      {place.name}
                    </button>
                    {pinnedPlaces.length > 1 && (
                      <button
                        type="button"
                        aria-label={`移除常用地點 ${place.name}`}
                        onClick={(e) => handleRemovePinnedDestination(place.id, e)}
                        className={`pr-1.5 pl-0.5 py-1 cursor-pointer opacity-70 hover:opacity-100 ${
                          isActive ? 'text-white' : 'text-[#666666]'
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 展開式：日本全國 52 地區與熱門景點搜尋選擇器 */}
          {pickerOpen && (
            <div
              id="japan-location-picker-panel"
              className="p-3 rounded-xl bg-[#FAF9F6] border border-[#1A1A1A] space-y-2.5 animate-fade-in"
            >
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#666666] absolute left-3 pointer-events-none" />
                <input
                  id="input-search-jp-place"
                  type="text"
                  enterKeyHint="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋城市或景點（如：河口湖、富士山、由布院、沖繩、箱根）"
                  className="w-full pl-8 pr-8 py-2 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="清除搜尋"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 區域篩選標籤 */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {JAPAN_REGION_GROUPS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(reg)}
                    className={`shrink-0 px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                      regionFilter === reg
                        ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                        : 'bg-white border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>

              {/* 地點清單 */}
              <div className="max-h-[210px] overflow-y-auto grid grid-cols-2 gap-1.5 pr-0.5">
                {filteredDestinations.length === 0 ? (
                  <div className="col-span-2 py-4 text-center text-[12px] text-[#666666]">
                    找不到相符的日本地點，請試試縣市或鄰近大城市名稱。
                  </div>
                ) : (
                  filteredDestinations.map((dest) => {
                    const selected = dest.id === activePlace.id;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        id={`pick-dest-${dest.id}`}
                        onClick={() => handleSelectOrAddDestination(dest)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                            : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A]'
                        }`}
                      >
                        <div className="text-[12.5px] font-semibold truncate">
                          {dest.name}
                        </div>
                        <div
                          className={`text-[10.5px] truncate ${
                            selected ? 'text-white/75' : 'text-[#666666]'
                          }`}
                        >
                          {dest.subLabel}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 一週 7 日天氣預報完整列表（一次完整顯示 7 天，無須左右捲動隱藏） */}
          <div
            id="weekly-weather-list"
            className="rounded-xl border border-[#E2E2DF] bg-[#FAF9F6] overflow-hidden"
          >
            <div className="px-3 py-1.5 bg-white border-b border-[#E2E2DF] grid grid-cols-12 text-[11px] font-medium text-[#666666]">
              <span className="col-span-4">日期（一週預報）</span>
              <span className="col-span-4">天氣狀況</span>
              <span className="col-span-2 text-right">降雨率</span>
              <span className="col-span-2 text-right">氣溫</span>
            </div>

            {weatherLoading && activeWeeklyForecast.length === 0 ? (
              <div className="py-10 text-center text-[12.5px] text-[#666666]">
                正在載入 {activePlace.name} 一週天氣預報...
              </div>
            ) : activeWeeklyForecast.length === 0 ? (
              <div className="py-8 px-4 text-center text-[12.5px] text-[#666666]">
                目前處於離線狀態，連線後即可即時載入 {activePlace.name} 的日本氣象廳一週預報。
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E2DF]">
                {activeWeeklyForecast.map((day, idx) => (
                  <li
                    key={day.date}
                    className={`px-3 py-2 grid grid-cols-12 items-center gap-1 text-[12.5px] num-tabular ${
                      idx === 0 ? 'bg-white font-medium' : 'bg-[#FAF9F6]'
                    }`}
                  >
                    {/* 日期與星期 */}
                    <div className="col-span-4 flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-[#1A1A1A]">{day.shortDate}</span>
                      <span
                        className={`text-[11.5px] truncate ${
                          idx === 0 ? 'text-[#1A1A1A] font-semibold' : 'text-[#666666]'
                        }`}
                      >
                        {day.weekdayLabel}
                      </span>
                    </div>

                    {/* 黑白極簡天氣圖示 ＋ 天氣狀況 */}
                    <div className="col-span-4 flex items-center gap-1.5 min-w-0 text-[#1A1A1A]">
                      <MonochromeWeatherIcon kind={day.icon} className="w-4 h-4 shrink-0" />
                      <span className="text-[12px] truncate">{day.condition}</span>
                    </div>

                    {/* 降雨機率 */}
                    <div className="col-span-2 text-right text-[11.5px] text-[#666666]">
                      {day.pop !== null ? `${day.pop}%` : '--'}
                    </div>

                    {/* 最低 / 最高氣溫 */}
                    <div className="col-span-2 text-right whitespace-nowrap">
                      {day.tempMin !== null && day.tempMax !== null ? (
                        <>
                          <span className="text-[#666666] text-[11.5px]">{day.tempMin}°</span>
                          <span className="text-[#A3A3A3] mx-0.5">/</span>
                          <span className="font-bold text-[#1A1A1A]">{day.tempMax}°</span>
                        </>
                      ) : day.tempMax !== null ? (
                        <span className="font-bold text-[#1A1A1A]">{day.tempMax}°C</span>
                      ) : (
                        <span className="text-[#A3A3A3]">--</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#666666]">
            <span>來源：日本氣象廳 (JMA) 官方週間預報</span>
            {activeWeeklyForecast.length > 0 && (
              <button
                type="button"
                id="btn-share-weekly-weather"
                onClick={handleShareWeeklyWeather}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11.5px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                {copiedId === `weather_${activePlace.id}` ? (
                  <>
                    <Check className="w-3 h-3" />
                    已複製一週天氣
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" strokeWidth={1.7} />
                    分享此地一週天氣
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 分頁 1：最新日本旅遊新聞動態 */}
      {activeTab === 'news' && (
        <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-0.5">
          {meta.news.map((item) => {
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

      {/* 分頁 2：2026–27 赴日必讀新制 */}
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
