import type { Step } from '../types/stepnote';
import { parseTimeToMinutes } from './time';

export type MapsParseResult =
  | { kind: 'empty' }
  | { kind: 'short'; mapUrl: string }
  | { kind: 'parsed'; title: string; mapUrl: string }
  | { kind: 'url_only'; mapUrl: string }
  | { kind: 'invalid' };

const SHORT_MAP_HOSTS = [
  'maps.app.goo.gl',
  'goo.gl',
  'g.co',
  'bit.ly',
  'tinyurl.com',
];

const COORD_ONLY_REGEX = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;

function decodePlaceText(raw: string): string {
  try {
    const plusRestored = raw.replace(/\+/g, ' ');
    return decodeURIComponent(plusRestored).trim();
  } catch {
    return raw.replace(/\+/g, ' ').trim();
  }
}

function cleanCandidateTitle(raw: string): string {
  const text = raw.trim();
  if (!text || text.startsWith('@') || COORD_ONLY_REGEX.test(text)) return '';
  // 處理 "?q=35.6585,139.7454 (東京鐵塔)" 座標附括號店名格式
  const coordLabelMatch = text.match(/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\(([^)]+)\)$/);
  if (coordLabelMatch && coordLabelMatch[1]) {
    return coordLabelMatch[1].trim();
  }
  return text;
}

function extractPrefixShareTitle(rawTrimmed: string, urlIndex: number): string {
  if (urlIndex <= 0) return '';
  const beforeUrl = rawTrimmed.slice(0, urlIndex).trim();
  if (!beforeUrl) return '';
  const firstLine = beforeUrl
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  if (!firstLine) return '';
  // Google Maps App 分享文字常見格式：「淺草寺 · 東京都台東區...」或「淺草寺 - Google 地圖」
  const cleaned = firstLine
    .split(/\s*[·｜|]\s*/)[0]
    .replace(/\s*-\s*Google\s*(?:地圖|Maps).*$/i, '')
    .replace(/^[「『"']+|[」』"']+$/g, '')
    .trim();
  if (
    !cleaned ||
    /^https?:\/\//i.test(cleaned) ||
    /^Google\s*(?:地圖|Maps|マップ)?$/i.test(cleaned) ||
    COORD_ONLY_REGEX.test(cleaned)
  ) {
    return '';
  }
  return cleaned;
}

/**
 * 解析使用者貼上的 Google Maps 網址或 Google Maps App 分享文字：
 * - 完整網址（含 /place/店名/、/search/店名 或 ?q=店名 / ?query=店名）：自動抽出店名與導航網址
 * - App 分享文字（如「店名\nhttps://maps.app.goo.gl/...」）：直接抽出前方店名與導航網址
 * - 純短網址（如 maps.app.goo.gl/... 或 goo.gl/maps/...）：回傳 kind: 'short' 供後端自動展開抓店名
 */
export function parseGoogleMapsUrlInput(rawInput: string): MapsParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'empty' };

  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (!urlMatch || urlMatch.index === undefined) {
    return { kind: 'invalid' };
  }

  const extractedUrl = urlMatch[0];
  const prefixTitle = extractPrefixShareTitle(trimmed, urlMatch.index);

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(extractedUrl);
  } catch {
    return { kind: 'invalid' };
  }

  const host = parsedUrl.hostname.toLowerCase();

  // 1. 檢查是否為短網址
  const isShortHost = SHORT_MAP_HOSTS.some(
    (h) => host === h || host.endsWith(`.${h}`)
  );
  if (isShortHost) {
    if (prefixTitle) {
      return {
        kind: 'parsed',
        title: prefixTitle,
        mapUrl: extractedUrl,
      };
    }
    return {
      kind: 'short',
      mapUrl: extractedUrl,
    };
  }

  // 2. 檢查是否為標準 Google Maps 完整網址
  const isGoogleMaps =
    host.includes('google.') &&
    (parsedUrl.pathname.includes('/maps') ||
      host.startsWith('maps.google.') ||
      parsedUrl.searchParams.has('q') ||
      parsedUrl.searchParams.has('query') ||
      parsedUrl.searchParams.has('cid') ||
      parsedUrl.searchParams.has('ftid'));

  if (!isGoogleMaps) {
    return {
      kind: 'url_only',
      mapUrl: extractedUrl,
    };
  }

  // 2a. 解析 /maps/place/{店名}/... 或 /place/{店名}/...
  const placeMatch = parsedUrl.pathname.match(/\/place\/([^/]+)/i);
  if (placeMatch && placeMatch[1]) {
    const candidate = cleanCandidateTitle(decodePlaceText(placeMatch[1]));
    if (candidate) {
      return {
        kind: 'parsed',
        title: candidate,
        mapUrl: extractedUrl,
      };
    }
  }

  // 2b. 解析 /maps/search/{查詢詞}/...
  const searchMatch = parsedUrl.pathname.match(/\/maps\/search\/([^/]+)/i);
  if (searchMatch && searchMatch[1]) {
    const decoded = decodePlaceText(searchMatch[1]);
    if (decoded.toLowerCase() !== 'api=1') {
      const candidate = cleanCandidateTitle(decoded);
      if (candidate) {
        return {
          kind: 'parsed',
          title: candidate,
          mapUrl: extractedUrl,
        };
      }
    }
  }

  // 2c. 解析 Query 參數 (?q=店名, ?query=店名, ?destination=店名, ?daddr=店名)
  const queryKeys = ['q', 'query', 'destination', 'daddr'];
  for (const key of queryKeys) {
    const val = parsedUrl.searchParams.get(key);
    if (val) {
      const candidate = cleanCandidateTitle(val);
      if (candidate) {
        return {
          kind: 'parsed',
          title: candidate,
          mapUrl: extractedUrl,
        };
      }
    }
  }

  if (prefixTitle) {
    return {
      kind: 'parsed',
      title: prefixTitle,
      mapUrl: extractedUrl,
    };
  }

  return {
    kind: 'url_only',
    mapUrl: extractedUrl,
  };
}

const RESOLVABLE_GOOGLE_HOST_REGEX =
  /^(?:maps\.app\.goo\.gl|goo\.gl|g\.co|(?:www\.|maps\.)?google\.(?:com|co\.jp|com\.tw|co\.kr|co\.th|com\.vn|com\.hk))$/i;

export function canRemoteResolveGoogleMapsUrl(mapUrl: string): boolean {
  try {
    const u = new URL(mapUrl);
    return u.protocol === 'https:' && RESOLVABLE_GOOGLE_HOST_REGEX.test(u.hostname);
  } catch {
    return false;
  }
}

const remoteResolveCache = new Map<string, { title: string | null; resolvedUrl: string }>();

/**
 * 透過同源 `/api/resolve-map-url` 展開 Google Maps 短網址（maps.app.goo.gl / goo.gl）或 CID 連結並取得地點名稱
 */
export async function resolveRemoteGoogleMapsUrl(
  mapUrl: string
): Promise<{ title: string | null; resolvedUrl: string }> {
  const cached = remoteResolveCache.get(mapUrl);
  if (cached) return cached;

  if (!canRemoteResolveGoogleMapsUrl(mapUrl)) {
    return { title: null, resolvedUrl: mapUrl };
  }

  try {
    const res = await fetch(`/api/resolve-map-url?url=${encodeURIComponent(mapUrl)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6500),
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string | null;
        resolvedUrl?: string;
      };
      const result = {
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null,
        resolvedUrl:
          typeof data.resolvedUrl === 'string' && data.resolvedUrl.trim()
            ? data.resolvedUrl.trim()
            : mapUrl,
      };
      remoteResolveCache.set(mapUrl, result);
      return result;
    }
  } catch {
    // 離線或逾時時安全退回原網址
  }

  return { title: null, resolvedUrl: mapUrl };
}

function extractCoordinateFromText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (COORD_ONLY_REGEX.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  // 精確圖釘座標 !3d{lat}!4d{lng}
  const pinMatch = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (pinMatch) {
    return `${pinMatch[1]},${pinMatch[2]}`;
  }
  // 網址路徑座標 /@{lat},{lng}
  const atMatch = trimmed.match(/\/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    return `${atMatch[1]},${atMatch[2]}`;
  }
  return null;
}

/**
 * 依當日時間順序抓取所有「必去（must）」行程，組合 Google Maps 多點路線導航網址
 */
export function buildDailyGoogleMapsDirUrl(
  steps: Step[]
): { ok: true; url: string; count: number } | { ok: false; count: number } {
  const mustSteps = steps
    .map((step, idx) => ({ step, idx }))
    .filter(({ step }) => step.status === 'must')
    .sort((a, b) => {
      const diff = parseTimeToMinutes(a.step.startTime) - parseTimeToMinutes(b.step.startTime);
      return diff !== 0 ? diff : a.idx - b.idx;
    })
    .map(({ step }) => step);

  const waypoints: string[] = [];

  for (const step of mustSteps) {
    const cleanTitle = step.title.trim();
    const coord = extractCoordinateFromText(step.mapUrl || '');

    if (cleanTitle) {
      waypoints.push(cleanTitle);
    } else if (coord) {
      waypoints.push(coord);
    } else if (step.mapUrl && !/^https?:\/\//i.test(step.mapUrl.trim())) {
      const addr = step.mapUrl.trim();
      if (addr) waypoints.push(addr);
    }
  }

  if (waypoints.length < 2) {
    return { ok: false, count: waypoints.length };
  }

  const encodedPath = waypoints.map((wp) => encodeURIComponent(wp)).join('/');
  return {
    ok: true,
    count: waypoints.length,
    url: `https://www.google.com/maps/dir/${encodedPath}`,
  };
}
