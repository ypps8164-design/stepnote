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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COUNTRIES,
  COUNTRY_IDS,
  FEED_COUNTRY_STORAGE_KEY,
  formatCountryRateDisplay,
  getTripCountry,
  isCountryId,
  type GlobalCityPreset,
  type LiveNewsArticle,
} from '../data/countries';
import { CURRENCY_META, type CountryId, type Trip } from '../types/stepnote';
import {
  fetchOpenMeteoWeekly,
  getCachedOpenMeteoWeekly,
  searchCitiesInCountry,
  type GeocodedCityResult,
} from '../utils/globalWeather';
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

const DEST_FEED_CACHE_KEY = 'stepnote_dest_feed_cache_v1';
const JP_WEATHER_LOC_PREF_KEY = 'stepnote_jp_weather_prefs_v1';
const JP_WEATHER_FORECAST_CACHE_KEY = 'stepnote_jp_weekly_forecasts_v1';
const GLOBAL_WEATHER_LOC_PREF_KEY = 'stepnote_global_weather_prefs_v1';

interface JapanWeatherPrefs {
  activeId: string;
  pinnedIds: string[];
}

interface GlobalCountryWeatherPrefs {
  activeId: string;
  pinnedCities: GlobalCityPreset[];
}

interface CountryFeedMeta {
  rateToTwd: number | null;
  news: LiveNewsArticle[];
  isLive: boolean;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '最新';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '最新';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

function resolveInitialCountry(recentTrip: Trip | null): CountryId {
  try {
    const saved = localStorage.getItem(FEED_COUNTRY_STORAGE_KEY);
    if (isCountryId(saved)) return saved;
  } catch {
    // ignore
  }
  const fromTrip = getTripCountry(recentTrip);
  if (fromTrip) return fromTrip;
  return 'jp';
}

function loadJapanLocationPrefs(recentTripTitle?: string): JapanWeatherPrefs {
  try {
    const raw = localStorage.getItem(JP_WEATHER_LOC_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<JapanWeatherPrefs>;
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

function saveJapanLocationPrefs(prefs: JapanWeatherPrefs): void {
  try {
    localStorage.setItem(JP_WEATHER_LOC_PREF_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function createDefaultGlobalPrefs(countryId: CountryId): GlobalCountryWeatherPrefs {
  const cfg = COUNTRIES[countryId];
  const defaults = cfg.defaultPinnedCityIds
    .map((id) => cfg.cities.find((c) => c.id === id))
    .filter((c): c is GlobalCityPreset => Boolean(c));
  const list = defaults.length > 0 ? defaults : cfg.cities.slice(0, 5);
  return {
    activeId: list[0]?.id || '',
    pinnedCities: list,
  };
}

function loadAllGlobalWeatherPrefs(): Partial<Record<CountryId, GlobalCountryWeatherPrefs>> {
  try {
    const raw = localStorage.getItem(GLOBAL_WEATHER_LOC_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<CountryId, GlobalCountryWeatherPrefs>>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveAllGlobalWeatherPrefs(
  map: Partial<Record<CountryId, GlobalCountryWeatherPrefs>>
): void {
  try {
    localStorage.setItem(GLOBAL_WEATHER_LOC_PREF_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadCachedFeedMetaMap(): Partial<Record<CountryId, CountryFeedMeta>> {
  try {
    const raw = localStorage.getItem(DEST_FEED_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<CountryId, CountryFeedMeta>>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function loadCachedJapanForecastMap(): Record<string, DailyForecastItem[]> {
  try {
    const raw = localStorage.getItem(JP_WEATHER_FORECAST_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, DailyForecastItem[]>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

async function fetchCountryFeed(
  countryId: CountryId,
  jmaCode?: string
): Promise<{
  rateToTwd: number | null;
  news: LiveNewsArticle[] | null;
  jmaForecast: DailyForecastItem[];
  isLive: boolean;
}> {
  const cfg = COUNTRIES[countryId];
  const qs =
    countryId === 'jp' && jmaCode
      ? `?country=jp&jmaCode=${encodeURIComponent(jmaCode)}`
      : `?country=${encodeURIComponent(countryId)}`;

  try {
    const apiRes = await fetch(`/api/travel-feed${qs}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && ct.includes('application/json')) {
      const data = (await apiRes.json()) as {
        rateToTwd?: number | null;
        jpyToTwd?: number | null;
        jmaRaw?: unknown;
        news?: LiveNewsArticle[];
      };
      const jmaForecast =
        countryId === 'jp' && data.jmaRaw ? parseJmaWeeklyForecast(data.jmaRaw) : [];
      const hasLiveNews = Array.isArray(data.news) && data.news.length > 0;
      const rateVal =
        typeof data.rateToTwd === 'number'
          ? data.rateToTwd
          : typeof data.jpyToTwd === 'number'
            ? data.jpyToTwd
            : null;
      return {
        rateToTwd: rateVal,
        news: hasLiveNews ? data.news! : null,
        jmaForecast,
        isLive: Boolean(hasLiveNews || jmaForecast.length > 0 || rateVal),
      };
    }
  } catch {
    // fall through to direct fallback
  }

  const [rateSettled, jmaSettled] = await Promise.allSettled([
    fetch(`https://open.er-api.com/v6/latest/${cfg.currency}`).then((r) =>
      r.ok ? r.json() : null
    ),
    countryId === 'jp' && jmaCode ? fetchDestinationWeeklyForecast(jmaCode) : Promise.resolve([]),
  ]);

  let rateToTwd: number | null = null;
  if (
    rateSettled.status === 'fulfilled' &&
    rateSettled.value?.rates &&
    typeof rateSettled.value.rates.TWD === 'number'
  ) {
    rateToTwd = Number(rateSettled.value.rates.TWD.toPrecision(6));
  }

  const jmaForecast = jmaSettled.status === 'fulfilled' ? jmaSettled.value : [];

  return {
    rateToTwd,
    news: null,
    jmaForecast,
    isLive: Boolean(rateToTwd || jmaForecast.length > 0),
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

interface DestinationFeedCardProps {
  recentTrip: Trip | null;
  onAddReminderToTrip?: (reminderText: string) => void;
  onApplyLiveRateToTrip?: (rate: number) => void;
}

type FeedTab = 'weather' | 'news' | 'policy' | 'official';

export const DestinationFeedCard: React.FC<DestinationFeedCardProps> = ({
  recentTrip,
  onAddReminderToTrip,
  onApplyLiveRateToTrip,
}) => {
  const [countryId, setCountryId] = useState<CountryId>(() => resolveInitialCountry(recentTrip));
  const [activeTab, setActiveTab] = useState<FeedTab>('weather');

  // 日本地區選擇與 JMA 快取
  const [jpPrefs, setJpPrefs] = useState<JapanWeatherPrefs>(() =>
    loadJapanLocationPrefs(recentTrip?.title)
  );
  const [jpForecastCache, setJpForecastCache] = useState<Record<string, DailyForecastItem[]>>(() =>
    loadCachedJapanForecastMap()
  );
  const [jpRegionFilter, setJpRegionFilter] = useState<'全部' | JapanRegionGroup>('全部');

  // 其他五國城市選擇與 Open-Meteo 快取
  const [globalPrefsMap, setGlobalPrefsMap] = useState<
    Partial<Record<CountryId, GlobalCountryWeatherPrefs>>
  >(() => loadAllGlobalWeatherPrefs());
  const [globalForecastMap, setGlobalForecastMap] = useState<
    Record<string, { items: DailyForecastItem[]; fromOfflineCache: boolean }>
  >({});

  // 共用搜尋面板狀態
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [geoSearchResults, setGeoSearchResults] = useState<GeocodedCityResult[]>([]);
  const [geoSearching, setGeoSearching] = useState(false);

  // 各國旅訊與匯率快取
  const [metaMap, setMetaMap] = useState<Partial<Record<CountryId, CountryFeedMeta>>>(() =>
    loadCachedFeedMetaMap()
  );
  const fetchedCountriesRef = useRef<Set<CountryId>>(new Set());

  const [loading, setLoading] = useState<boolean>(false);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addedReminderIds, setAddedReminderIds] = useState<Record<string, boolean>>({});
  const [appliedRateDone, setAppliedRateDone] = useState(false);

  const countryConfig = COUNTRIES[countryId];
  const isJapan = countryId === 'jp';

  const currentMeta: CountryFeedMeta = useMemo(() => {
    const saved = metaMap[countryId];
    return {
      rateToTwd: saved?.rateToTwd ?? null,
      news:
        saved?.news && saved.news.length > 0 ? saved.news : countryConfig.fallbackNews,
      isLive: Boolean(saved?.isLive),
    };
  }, [metaMap, countryId, countryConfig.fallbackNews]);

  // 日本活躍地點
  const activeJpPlace: JapanDestination = useMemo(
    () => getDestinationById(jpPrefs.activeId),
    [jpPrefs.activeId]
  );
  const pinnedJpPlaces: JapanDestination[] = useMemo(
    () => jpPrefs.pinnedIds.map((id) => getDestinationById(id)),
    [jpPrefs.pinnedIds]
  );

  // 非日本活躍城市
  const currentGlobalPrefs: GlobalCountryWeatherPrefs = useMemo(() => {
    if (isJapan) return { activeId: '', pinnedCities: [] };
    return globalPrefsMap[countryId] || createDefaultGlobalPrefs(countryId);
  }, [isJapan, globalPrefsMap, countryId]);

  const activeGlobalCity: GlobalCityPreset | null = useMemo(() => {
    if (isJapan) return null;
    return (
      currentGlobalPrefs.pinnedCities.find((c) => c.id === currentGlobalPrefs.activeId) ||
      currentGlobalPrefs.pinnedCities[0] ||
      countryConfig.cities[0] ||
      null
    );
  }, [isJapan, currentGlobalPrefs, countryConfig.cities]);

  const activeCityName = isJapan ? activeJpPlace.name : activeGlobalCity?.name || countryConfig.label;
  const activeCitySubLabel = isJapan
    ? activeJpPlace.subLabel
    : activeGlobalCity?.subLabel || '';
  const activeCityId = isJapan ? activeJpPlace.id : activeGlobalCity?.id || countryId;

  const activeGlobalState = activeGlobalCity ? globalForecastMap[activeGlobalCity.id] : undefined;
  const activeWeeklyForecast: DailyForecastItem[] = isJapan
    ? jpForecastCache[activeJpPlace.jmaCode] || []
    : activeGlobalState?.items ||
      (activeGlobalCity
        ? getCachedOpenMeteoWeekly(activeGlobalCity.lat, activeGlobalCity.lon)?.items || []
        : []);

  const isUsingOfflineWeatherCache = !isJapan && Boolean(activeGlobalState?.fromOfflineCache);

  const filteredJpDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return JAPAN_DESTINATIONS.filter((dest) => {
      if (jpRegionFilter !== '全部' && dest.region !== jpRegionFilter) return false;
      if (!q) return true;
      return (
        dest.name.toLowerCase().includes(q) ||
        dest.subLabel.toLowerCase().includes(q) ||
        dest.region.toLowerCase().includes(q) ||
        dest.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, jpRegionFilter]);

  const filteredGlobalPresets = useMemo(() => {
    if (isJapan) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return countryConfig.cities;
    return countryConfig.cities.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subLabel.toLowerCase().includes(q) ||
        c.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [isJapan, countryConfig.cities, searchQuery]);

  const saveJpForecast = useCallback((jmaCode: string, days: DailyForecastItem[]) => {
    if (days.length === 0) return;
    setJpForecastCache((prev) => {
      const next = { ...prev, [jmaCode]: days };
      try {
        localStorage.setItem(JP_WEATHER_FORECAST_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const saveCountryMeta = useCallback(
    (targetCountry: CountryId, incoming: Partial<CountryFeedMeta>) => {
      setMetaMap((prev) => {
        const existing = prev[targetCountry];
        const fallbackNews = COUNTRIES[targetCountry].fallbackNews;
        const nextEntry: CountryFeedMeta = {
          rateToTwd: incoming.rateToTwd ?? existing?.rateToTwd ?? null,
          news:
            incoming.news && incoming.news.length > 0
              ? incoming.news
              : existing?.news && existing.news.length > 0
                ? existing.news
                : fallbackNews,
          isLive: Boolean(incoming.isLive || existing?.isLive),
        };
        const next = { ...prev, [targetCountry]: nextEntry };
        try {
          localStorage.setItem(DEST_FEED_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const loadGlobalCityWeather = useCallback(
    (city: GlobalCityPreset, forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCachedOpenMeteoWeekly(city.lat, city.lon);
        if (cached?.isFresh) {
          setGlobalForecastMap((prev) => ({
            ...prev,
            [city.id]: { items: cached.items, fromOfflineCache: false },
          }));
          return;
        }
      }
      setWeatherLoading(true);
      fetchOpenMeteoWeekly(city.lat, city.lon, { forceRefresh })
        .then((res) => {
          if (res.items.length > 0) {
            setGlobalForecastMap((prev) => ({
              ...prev,
              [city.id]: res,
            }));
          }
        })
        .catch(() => {})
        .finally(() => setWeatherLoading(false));
    },
    []
  );

  // 切換國家或初次載入時抓取該國旅訊、匯率與活躍城市一週天氣
  useEffect(() => {
    let active = true;
    const jmaCode = countryId === 'jp' ? activeJpPlace.jmaCode : undefined;

    if (!fetchedCountriesRef.current.has(countryId)) {
      fetchedCountriesRef.current.add(countryId);
      fetchCountryFeed(countryId, jmaCode)
        .then((res) => {
          if (!active) return;
          if (countryId === 'jp' && jmaCode && res.jmaForecast.length > 0) {
            saveJpForecast(jmaCode, res.jmaForecast);
          }
          saveCountryMeta(countryId, {
            rateToTwd: res.rateToTwd,
            news: res.news || undefined,
            isLive: res.isLive,
          });
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    if (countryId !== 'jp' && activeGlobalCity) {
      const targetCity = activeGlobalCity;
      const cached = getCachedOpenMeteoWeekly(targetCity.lat, targetCity.lon);
      if (!cached?.isFresh) {
        fetchOpenMeteoWeekly(targetCity.lat, targetCity.lon)
          .then((res) => {
            if (!active || res.items.length === 0) return;
            setGlobalForecastMap((prev) => ({
              ...prev,
              [targetCity.id]: res,
            }));
          })
          .catch(() => {})
          .finally(() => {
            if (active) setWeatherLoading(false);
          });
      }
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryId]);

  // 非日本國家：搜尋框輸入 2 字以上時，延遲 350ms 查詢 Open-Meteo Geocoding
  useEffect(() => {
    const q = searchQuery.trim();
    if (isJapan || !pickerOpen || q.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setGeoSearching(true);
      searchCitiesInCountry(q, countryConfig.iso2)
        .then((results) => {
          if (!cancelled) setGeoSearchResults(results);
        })
        .catch(() => {
          if (!cancelled) setGeoSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setGeoSearching(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isJapan, pickerOpen, searchQuery, countryConfig.iso2]);

  const handleSelectCountry = (nextCountry: CountryId) => {
    if (nextCountry === countryId) return;
    setCountryId(nextCountry);
    setPickerOpen(false);
    setSearchQuery('');
    setGeoSearchResults([]);
    setAppliedRateDone(false);
    try {
      localStorage.setItem(FEED_COUNTRY_STORAGE_KEY, nextCountry);
    } catch {
      // ignore
    }
  };

  const loadJpCityWeather = useCallback(
    (dest: JapanDestination, forceRefresh = false) => {
      if (!forceRefresh && jpForecastCache[dest.jmaCode]?.length >= 5) {
        return;
      }
      setWeatherLoading(true);
      fetchDestinationWeeklyForecast(dest.jmaCode)
        .then((days) => {
          if (days.length > 0) saveJpForecast(dest.jmaCode, days);
        })
        .catch(() => {})
        .finally(() => setWeatherLoading(false));
    },
    [jpForecastCache, saveJpForecast]
  );

  const handleSelectJpDestination = (dest: JapanDestination) => {
    const nextPinned = jpPrefs.pinnedIds.includes(dest.id)
      ? jpPrefs.pinnedIds
      : [dest.id, ...jpPrefs.pinnedIds].slice(0, 6);
    const nextPrefs: JapanWeatherPrefs = {
      activeId: dest.id,
      pinnedIds: nextPinned,
    };
    setJpPrefs(nextPrefs);
    saveJapanLocationPrefs(nextPrefs);
    setPickerOpen(false);
    setSearchQuery('');
    loadJpCityWeather(dest);
  };

  const handleRemoveJpDestination = (removeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (jpPrefs.pinnedIds.length <= 1) return;
    const remaining = jpPrefs.pinnedIds.filter((id) => id !== removeId);
    const nextActive = jpPrefs.activeId === removeId ? remaining[0] : jpPrefs.activeId;
    const nextPrefs: JapanWeatherPrefs = {
      activeId: nextActive,
      pinnedIds: remaining,
    };
    setJpPrefs(nextPrefs);
    saveJapanLocationPrefs(nextPrefs);
    if (nextActive !== jpPrefs.activeId) {
      loadJpCityWeather(getDestinationById(nextActive));
    }
  };

  const handleSelectGlobalCity = (city: GlobalCityPreset) => {
    const exists = currentGlobalPrefs.pinnedCities.some((c) => c.id === city.id);
    const nextPinned = exists
      ? currentGlobalPrefs.pinnedCities
      : [city, ...currentGlobalPrefs.pinnedCities].slice(0, 6);
    const nextCountryPrefs: GlobalCountryWeatherPrefs = {
      activeId: city.id,
      pinnedCities: nextPinned,
    };
    const nextMap = { ...globalPrefsMap, [countryId]: nextCountryPrefs };
    setGlobalPrefsMap(nextMap);
    saveAllGlobalWeatherPrefs(nextMap);
    setPickerOpen(false);
    setSearchQuery('');
    setGeoSearchResults([]);
    loadGlobalCityWeather(city);
  };

  const handleRemoveGlobalCity = (removeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentGlobalPrefs.pinnedCities.length <= 1) return;
    const remaining = currentGlobalPrefs.pinnedCities.filter((c) => c.id !== removeId);
    const nextActive =
      currentGlobalPrefs.activeId === removeId ? remaining[0].id : currentGlobalPrefs.activeId;
    const nextCountryPrefs: GlobalCountryWeatherPrefs = {
      activeId: nextActive,
      pinnedCities: remaining,
    };
    const nextMap = { ...globalPrefsMap, [countryId]: nextCountryPrefs };
    setGlobalPrefsMap(nextMap);
    saveAllGlobalWeatherPrefs(nextMap);
    if (nextActive !== currentGlobalPrefs.activeId) {
      const target = remaining.find((c) => c.id === nextActive);
      if (target) loadGlobalCityWeather(target);
    }
  };

  const handleManualRefresh = () => {
    setLoading(true);
    setWeatherLoading(true);
    const jmaCode = isJapan ? activeJpPlace.jmaCode : undefined;

    const tasks: Promise<unknown>[] = [
      fetchCountryFeed(countryId, jmaCode).then((res) => {
        if (isJapan && jmaCode && res.jmaForecast.length > 0) {
          saveJpForecast(jmaCode, res.jmaForecast);
        }
        saveCountryMeta(countryId, {
          rateToTwd: res.rateToTwd,
          news: res.news || undefined,
          isLive: res.isLive,
        });
      }),
    ];

    if (!isJapan && activeGlobalCity) {
      tasks.push(
        fetchOpenMeteoWeekly(activeGlobalCity.lat, activeGlobalCity.lon, {
          forceRefresh: true,
        }).then((res) => {
          if (res.items.length > 0) {
            setGlobalForecastMap((prev) => ({
              ...prev,
              [activeGlobalCity.id]: res,
            }));
          }
        })
      );
    }

    Promise.allSettled(tasks).finally(() => {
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
    const text = `【${countryConfig.label}・${activeCityName} 一週天氣預報】\n${lines.join('\n')}\n（資料來源：${countryConfig.weatherSourceLabel}）`;
    void handleShareItem(`weather_${activeCityId}`, `${activeCityName} 一週天氣`, text);
  };

  const fallbackRate = CURRENCY_META[countryConfig.currency]?.defaultRateToTwd ?? 1;
  const displayedRate = currentMeta.rateToTwd ?? fallbackRate;
  const formattedRateText = formatCountryRateDisplay(countryId, displayedRate);

  const canApplyRate = Boolean(
    currentMeta.rateToTwd &&
      recentTrip &&
      recentTrip.currency === countryConfig.currency &&
      recentTrip.baseCurrency === 'TWD'
  );

  // 合併非日本預設城市與線上搜尋結果（避免重複名稱）
  const combinedGlobalSearchResults = useMemo(() => {
    if (isJapan) return [];
    const presetNames = new Set(filteredGlobalPresets.map((c) => c.name.toLowerCase()));
    const extraGeo: GlobalCityPreset[] = geoSearchResults
      .filter((g) => !presetNames.has(g.name.toLowerCase()))
      .map((g) => ({
        id: g.id,
        name: g.name,
        subLabel: g.subLabel,
        lat: g.lat,
        lon: g.lon,
        keywords: [],
      }));
    return [...filteredGlobalPresets, ...extraGeo];
  }, [isJapan, filteredGlobalPresets, geoSearchResults]);

  return (
    <div
      id="japan-travel-info-hub"
      className="rounded-2xl bg-white border border-[#D6D5D0] p-4 sm:p-5 space-y-3.5"
    >
      {/* 頂部標題列：和紙印記 ＋ 近期目的地旅訊 ＋ 更新鈕 */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E2DF]">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo-mark.png"
            alt="步旅目的地旅訊"
            className="w-10 h-10 object-contain shrink-0 block"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A] shrink-0" />
              <span className="text-[11px] font-medium tracking-wider text-[#666666] num-tabular truncate">
                {currentMeta.isLive
                  ? `${countryConfig.enLabel} LIVE · 即時連線`
                  : `${countryConfig.enLabel} BRIEF · 最新情報`}
              </span>
            </div>
            <h2 className="font-serif-jp text-[17px] sm:text-[18px] font-bold text-[#1A1A1A]">
              近期目的地旅訊
            </h2>
          </div>
        </div>

        <button
          type="button"
          id="btn-refresh-japan-feed"
          onClick={handleManualRefresh}
          disabled={loading || weatherLoading}
          title={`重新整理最新${countryConfig.label}天氣、匯率與旅訊`}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading || weatherLoading ? 'animate-spin' : ''}`}
            strokeWidth={1.7}
          />
          <span className="hidden min-[380px]:inline">更新</span>
        </button>
      </div>

      {/* 國家快速切換條（預設日本，支援日／韓／泰／越／美／中） */}
      <div
        role="group"
        aria-label="選擇近期目的地國家"
        className="grid grid-cols-6 gap-1"
      >
        {COUNTRY_IDS.map((cid) => {
          const item = COUNTRIES[cid];
          const selected = cid === countryId;
          return (
            <button
              key={cid}
              type="button"
              id={`chip-country-${cid}`}
              aria-pressed={selected}
              onClick={() => handleSelectCountry(cid)}
              className={`py-1.5 rounded-lg text-[12.5px] text-center border transition-colors cursor-pointer ${
                selected
                  ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-semibold'
                  : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 即時匯率條 */}
      <div className="rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="text-[12.5px] text-[#666666] num-tabular">
          {countryConfig.label}即時匯率：
          <strong className="text-[#1A1A1A] font-bold ml-1">{formattedRateText}</strong>
        </div>

        {canApplyRate && currentMeta.rateToTwd && onApplyLiveRateToTrip && (
          <button
            type="button"
            id="btn-apply-live-rate"
            onClick={() => {
              onApplyLiveRateToTrip(Number(currentMeta.rateToTwd!.toPrecision(4)));
              setAppliedRateDone(true);
              window.setTimeout(() => setAppliedRateDone(false), 2500);
            }}
            className="px-2.5 py-0.5 rounded-md bg-white border border-[#1A1A1A] text-[11px] font-semibold text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white transition-colors cursor-pointer"
          >
            {appliedRateDone ? '✓ 已套用至手帳' : '套用匯率至手帳'}
          </button>
        )}
      </div>

      {/* 四分頁切換 */}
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
          出發前提醒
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

      {/* 分頁 0：自訂城市 ＋ 一週 7 日天氣預報 */}
      {activeTab === 'weather' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#1A1A1A] shrink-0" strokeWidth={1.8} />
                <span className="text-[13.5px] font-bold text-[#1A1A1A] truncate">
                  {activeCityName}
                </span>
                {activeCitySubLabel && (
                  <span className="text-[11.5px] text-[#666666] truncate">
                    · {activeCitySubLabel}
                  </span>
                )}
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

            {/* 已釘選城市快速切換列 */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isJapan
                ? pinnedJpPlaces.map((place) => {
                    const isActive = place.id === activeJpPlace.id;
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
                          onClick={() => handleSelectJpDestination(place)}
                          className="px-2.5 py-1 cursor-pointer"
                        >
                          {place.name}
                        </button>
                        {pinnedJpPlaces.length > 1 && (
                          <button
                            type="button"
                            aria-label={`移除常用地點 ${place.name}`}
                            onClick={(e) => handleRemoveJpDestination(place.id, e)}
                            className={`pr-1.5 pl-0.5 py-1 cursor-pointer opacity-70 hover:opacity-100 ${
                              isActive ? 'text-white' : 'text-[#666666]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })
                : currentGlobalPrefs.pinnedCities.map((city) => {
                    const isActive = city.id === activeGlobalCity?.id;
                    return (
                      <div
                        key={city.id}
                        className={`inline-flex items-center rounded-md border text-[12px] transition-colors ${
                          isActive
                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-semibold'
                            : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#1A1A1A] hover:border-[#1A1A1A]'
                        }`}
                      >
                        <button
                          type="button"
                          id={`chip-weather-place-${city.id}`}
                          onClick={() => handleSelectGlobalCity(city)}
                          className="px-2.5 py-1 cursor-pointer"
                        >
                          {city.name}
                        </button>
                        {currentGlobalPrefs.pinnedCities.length > 1 && (
                          <button
                            type="button"
                            aria-label={`移除常用地點 ${city.name}`}
                            onClick={(e) => handleRemoveGlobalCity(city.id, e)}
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

          {/* 展開式：地點搜尋選擇器（日本用 JMA 52 區；其他五國用預設熱門城市 ＋ Open-Meteo 線上搜尋） */}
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
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSearchQuery(nextVal);
                    if (nextVal.trim().length < 2) {
                      setGeoSearchResults([]);
                      setGeoSearching(false);
                    }
                  }}
                  placeholder={
                    isJapan
                      ? '搜尋城市或景點（如：河口湖、富士山、由布院、沖繩、箱根）'
                      : `搜尋${countryConfig.label}任意城市（輸入中英文皆可）`
                  }
                  className="w-full pl-8 pr-8 py-2 rounded-lg bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="清除搜尋"
                    onClick={() => {
                      setSearchQuery('');
                      setGeoSearchResults([]);
                      setGeoSearching(false);
                    }}
                    className="absolute right-2.5 p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isJapan && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {JAPAN_REGION_GROUPS.map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setJpRegionFilter(reg)}
                      className={`shrink-0 px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                        jpRegionFilter === reg
                          ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-medium'
                          : 'bg-white border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              )}

              <div className="max-h-[210px] overflow-y-auto grid grid-cols-2 gap-1.5 pr-0.5">
                {isJapan ? (
                  filteredJpDestinations.length === 0 ? (
                    <div className="col-span-2 py-4 text-center text-[12px] text-[#666666]">
                      找不到相符的日本地點，請試試縣市或鄰近大城市名稱。
                    </div>
                  ) : (
                    filteredJpDestinations.map((dest) => {
                      const selected = dest.id === activeJpPlace.id;
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          id={`pick-dest-${dest.id}`}
                          onClick={() => handleSelectJpDestination(dest)}
                          className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                              : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A]'
                          }`}
                        >
                          <div className="text-[12.5px] font-semibold truncate">{dest.name}</div>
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
                  )
                ) : geoSearching && combinedGlobalSearchResults.length === 0 ? (
                  <div className="col-span-2 py-4 text-center text-[12px] text-[#666666]">
                    正在搜尋{countryConfig.label}城市...
                  </div>
                ) : combinedGlobalSearchResults.length === 0 ? (
                  <div className="col-span-2 py-4 text-center text-[12px] text-[#666666]">
                    找不到相符的{countryConfig.label}城市，可改輸入英文城市名稱（如 Krabi、Jeju）。
                  </div>
                ) : (
                  combinedGlobalSearchResults.map((city) => {
                    const selected = city.id === activeGlobalCity?.id;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        id={`pick-dest-${city.id}`}
                        onClick={() => handleSelectGlobalCity(city)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                            : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A]'
                        }`}
                      >
                        <div className="text-[12.5px] font-semibold truncate">{city.name}</div>
                        <div
                          className={`text-[10.5px] truncate ${
                            selected ? 'text-white/75' : 'text-[#666666]'
                          }`}
                        >
                          {city.subLabel}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 一週 7 日天氣預報完整列表 */}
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
                正在載入 {activeCityName} 一週天氣預報...
              </div>
            ) : activeWeeklyForecast.length === 0 ? (
              <div className="py-8 px-4 text-center text-[12.5px] text-[#666666]">
                目前處於離線狀態，連線後即可即時載入 {activeCityName} 的一週天氣預報。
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

                    <div className="col-span-4 flex items-center gap-1.5 min-w-0 text-[#1A1A1A]">
                      <MonochromeWeatherIcon kind={day.icon} className="w-4 h-4 shrink-0" />
                      <span className="text-[12px] truncate">{day.condition}</span>
                    </div>

                    <div className="col-span-2 text-right text-[11.5px] text-[#666666]">
                      {day.pop !== null ? `${day.pop}%` : '--'}
                    </div>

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
            <span>
              來源：{countryConfig.weatherSourceLabel}
              {isUsingOfflineWeatherCache ? '（離線快取）' : ''}
            </span>
            {activeWeeklyForecast.length > 0 && (
              <button
                type="button"
                id="btn-share-weekly-weather"
                onClick={handleShareWeeklyWeather}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[11.5px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                {copiedId === `weather_${activeCityId}` ? (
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

      {/* 分頁 1：最新旅遊新聞動態 */}
      {activeTab === 'news' && (
        <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-0.5">
          {currentMeta.news.map((item) => {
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
                        `【${countryConfig.label}旅訊分享】${item.title}`,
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

      {/* 分頁 2：出發前提醒（各國入境／簽證／交通與實用須知） */}
      {activeTab === 'policy' && (
        <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-0.5">
          {countryConfig.policyDigest.map((item) => {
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
                    官方說明
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>

                <h3 className="text-[14px] font-bold text-[#1A1A1A] leading-snug">{item.title}</h3>
                <p className="text-[12.5px] text-[#666666] leading-relaxed">{item.summary}</p>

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
          <p className="text-[11px] text-[#A3A3A3] px-1 pt-0.5">
            ※ 入境政策、簽證規定與費用可能隨時調整，實際請以各國官方公告為準。
          </p>
        </div>
      )}

      {/* 分頁 3：各國官方實用入口 */}
      {activeTab === 'official' && (
        <div className="space-y-2">
          {countryConfig.officialLinks.map((link) => (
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
                <p className="text-[12px] text-[#666666] mt-0.5 leading-relaxed">{link.desc}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#1A1A1A] shrink-0 mt-0.5" strokeWidth={1.8} />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
