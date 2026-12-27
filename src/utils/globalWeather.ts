import {
  formatDateLabels,
  type DailyForecastItem,
  type WeatherIconKind,
} from './japanWeather';

export interface GeocodedCityResult {
  id: string;
  name: string;
  subLabel: string;
  lat: number;
  lon: number;
}

interface CachedGlobalForecastEntry {
  updatedAt: number;
  items: DailyForecastItem[];
}

const GLOBAL_FORECAST_CACHE_KEY = 'stepnote_global_weekly_forecasts_v1';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 小時

/**
 * 將 WMO 國際氣象代碼轉換為繁體中文天氣描述與圖示分類
 */
export function wmoCodeToWeatherInfo(code: number): {
  condition: string;
  icon: WeatherIconKind;
} {
  if (code === 0) return { condition: '晴朗', icon: 'sun' };
  if (code === 1) return { condition: '大致晴朗', icon: 'sun' };
  if (code === 2) return { condition: '晴時多雲', icon: 'cloud-sun' };
  if (code === 3) return { condition: '陰天', icon: 'cloud' };
  if (code === 45 || code === 48) return { condition: '有霧', icon: 'cloud' };
  if (code === 51 || code === 53 || code === 55) return { condition: '毛毛雨', icon: 'rain' };
  if (code === 56 || code === 57) return { condition: '凍毛雨', icon: 'rain' };
  if (code === 61) return { condition: '小雨', icon: 'rain' };
  if (code === 63) return { condition: '中雨', icon: 'rain' };
  if (code === 65) return { condition: '大雨', icon: 'rain' };
  if (code === 66 || code === 67) return { condition: '凍雨', icon: 'rain' };
  if (code === 71) return { condition: '小雪', icon: 'snow' };
  if (code === 73) return { condition: '中雪', icon: 'snow' };
  if (code === 75 || code === 77) return { condition: '大雪', icon: 'snow' };
  if (code === 80 || code === 81 || code === 82) return { condition: '陣雨', icon: 'rain' };
  if (code === 85 || code === 86) return { condition: '陣雪', icon: 'snow' };
  if (code === 95 || code === 96 || code === 99) return { condition: '雷陣雨', icon: 'storm' };
  return { condition: '多雲', icon: 'cloud' };
}

interface OpenMeteoDailyRaw {
  daily?: {
    time?: string[];
    weather_code?: Array<number | null>;
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
  };
}

/**
 * 解析 Open-Meteo daily 7 日天氣 JSON 為統一的 DailyForecastItem[]
 */
export function parseOpenMeteoDaily(raw: unknown): DailyForecastItem[] {
  const daily = (raw as OpenMeteoDailyRaw | null)?.daily;
  if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) return [];

  return daily.time.slice(0, 7).map((dateStr, idx) => {
    const { shortDate, weekdayLabel } = formatDateLabels(String(dateStr), idx === 0);
    const wmo = daily.weather_code?.[idx];
    const { condition, icon } =
      typeof wmo === 'number' && !Number.isNaN(wmo)
        ? wmoCodeToWeatherInfo(wmo)
        : { condition: '多雲', icon: 'cloud' as WeatherIconKind };

    const rawMax = daily.temperature_2m_max?.[idx];
    const rawMin = daily.temperature_2m_min?.[idx];
    const rawPop = daily.precipitation_probability_max?.[idx];

    return {
      date: String(dateStr),
      shortDate,
      weekdayLabel,
      condition,
      icon,
      pop: typeof rawPop === 'number' && !Number.isNaN(rawPop) ? Math.round(rawPop) : null,
      tempMin: typeof rawMin === 'number' && !Number.isNaN(rawMin) ? Math.round(rawMin) : null,
      tempMax: typeof rawMax === 'number' && !Number.isNaN(rawMax) ? Math.round(rawMax) : null,
    };
  });
}

function makeCoordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

function readForecastCacheMap(): Record<string, CachedGlobalForecastEntry> {
  try {
    const raw = localStorage.getItem(GLOBAL_FORECAST_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, CachedGlobalForecastEntry>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function writeForecastCacheEntry(key: string, items: DailyForecastItem[]): void {
  try {
    const map = readForecastCacheMap();
    map[key] = { updatedAt: Date.now(), items };
    // 只保留最近 20 筆城市快取，避免佔用過多 localStorage
    const entries = Object.entries(map)
      .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
      .slice(0, 20);
    localStorage.setItem(GLOBAL_FORECAST_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage errors
  }
}

export function getCachedOpenMeteoWeekly(lat: number, lon: number): {
  items: DailyForecastItem[];
  isFresh: boolean;
} | null {
  const map = readForecastCacheMap();
  const entry = map[makeCoordKey(lat, lon)];
  if (!entry || !Array.isArray(entry.items) || entry.items.length === 0) return null;
  const isFresh = Date.now() - entry.updatedAt < CACHE_TTL_MS;
  return { items: entry.items, isFresh };
}

/**
 * 由瀏覽器端直接向 Open-Meteo 取得指定座標的一週 7 日預報（附 1 小時本機快取與離線降級）
 */
export async function fetchOpenMeteoWeekly(
  lat: number,
  lon: number,
  options?: { forceRefresh?: boolean }
): Promise<{ items: DailyForecastItem[]; fromOfflineCache: boolean }> {
  const key = makeCoordKey(lat, lon);
  const cached = getCachedOpenMeteoWeekly(lat, lon);

  if (!options?.forceRefresh && cached?.isFresh) {
    return { items: cached.items, fromOfflineCache: false };
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=7`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (res.ok) {
      const json = await res.json();
      const parsed = parseOpenMeteoDaily(json);
      if (parsed.length > 0) {
        writeForecastCacheEntry(key, parsed);
        return { items: parsed, fromOfflineCache: false };
      }
    }
  } catch {
    // 離線或連線失敗時退回快取
  }

  if (cached) {
    return { items: cached.items, fromOfflineCache: true };
  }

  return { items: [], fromOfflineCache: false };
}

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    id?: number;
    name?: string;
    admin1?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

/**
 * 透過 Open-Meteo Geocoding 搜尋指定國家內的城市（限定 iso2 國家代碼）
 */
export async function searchCitiesInCountry(
  query: string,
  iso2: string
): Promise<GeocodedCityResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const url =
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}` +
      `&count=8&language=zh&countryCode=${encodeURIComponent(iso2.toUpperCase())}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = (await res.json()) as OpenMeteoGeocodingResponse;
    if (!Array.isArray(data.results)) return [];

    const seen = new Set<string>();
    const results: GeocodedCityResult[] = [];
    for (const item of data.results) {
      if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number' || !item.name) {
        continue;
      }
      const dedupeKey = `${item.name}_${item.admin1 || ''}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      results.push({
        id: `geo_${iso2.toLowerCase()}_${item.id ?? `${item.latitude.toFixed(2)}_${item.longitude.toFixed(2)}`}`,
        name: item.name,
        subLabel: [item.admin1, item.country].filter(Boolean).join('・') || iso2.toUpperCase(),
        lat: item.latitude,
        lon: item.longitude,
      });
    }
    return results;
  } catch {
    return [];
  }
}
